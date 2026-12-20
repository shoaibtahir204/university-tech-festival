
const ResultPublication = require("../models/ResultPublication");
const Evaluation = require("../models/Evaluation");
const Team = require("../models/Team");
const Entry = require("../models/Entry");
const Attendance = require("../models/Attendance");
const Event = require("../models/Event");
const User = require("../models/User");
const mongoose = require("mongoose");
const {
  notifyRegistrationDecision
} = require("../services/notificationService");
const AuditTrail = require("../models/AuditTrail");
const { roundHalfUp2, isTeamQualified } = require("../controllers/resultController");

const publishResults = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({ message: "Only organizers can publish results." });
    }

    const { competitionId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const competition = await Event.findById(competitionId).session(session);
    if (!competition) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Competition not found." });
    }

    if (competition.format !== "Competition") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Results are only for competitions." });
    }

    if (competition.organizer.toString() !== req.user.userId) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ message: "You can only publish results for your own competitions." });
    }

    const attendance = await Attendance.findOne({ event: competitionId }).session(session);
    if (!attendance || attendance.status !== "Finalized") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Attendance must be finalized before publishing results." });
    }

    const existingPublication = await ResultPublication.findOne({ competition: competitionId }).session(session);
    let version = 1;
    let firstPublishedAt = null;

    if (existingPublication) {
      version = existingPublication.version + 1;
      firstPublishedAt = existingPublication.firstPublishedAt;
    }

    const teams = await Team.find({ competition: competitionId, status: "Locked" }).session(session);

    const teamResults = [];
    for (const team of teams) {
      const qualification = await isTeamQualified(team._id, attendance);

      const evaluations = await Evaluation.find({
        competition: competitionId,
        team: team._id,
        isDraft: false
      }).sort({ version: -1 }).session(session);

      const uniqueJudges = [...new Set(evaluations.map(e => e.judge.toString()))];

      let designAverage = 0, executionAverage = 0, impactAverage = 0, finalScore = 0;
      let hasAllEvaluations = uniqueJudges.length >= 3;

      if (hasAllEvaluations && evaluations.length >= 3) {
        const latestByJudge = {};
        for (const e of evaluations) {
          latestByJudge[e.judge.toString()] = e;
        }
        const latestEvals = Object.values(latestByJudge);
        if (latestEvals.length >= 3) {
          const dSum = latestEvals.reduce((s, e) => s + (e.design || 0), 0);
          const eSum = latestEvals.reduce((s, e) => s + (e.execution || 0), 0);
          const iSum = latestEvals.reduce((s, e) => s + (e.impact || 0), 0);
          designAverage = dSum / latestEvals.length;
          executionAverage = eSum / latestEvals.length;
          impactAverage = iSum / latestEvals.length;
          finalScore = (designAverage * 0.20) + (executionAverage * 0.45) + (impactAverage * 0.35);
        }
      }

      const entry = await Entry.findOne({ team: team._id, status: "Confirmed" }).session(session).sort({ submittedAt: 1 });

      teamResults.push({
        team: team._id,
        teamName: team.name,
        qualified: qualification.qualified,
        exclusionReason: qualification.qualified ? null : qualification.reason,
        designAverage,
        executionAverage,
        impactAverage,
        finalScore,
        submittedAt: entry ? entry.submittedAt : null
      });
    }

    const eligible = teamResults.filter(t => t.qualified);
    if (eligible.length === 0) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "At least one team must qualify to publish results." });
    }

    const allHaveEvaluations = eligible.every(t => t.finalScore !== null);
    if (!allHaveEvaluations) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Every eligible team must have three submitted evaluations." });
    }

    eligible.sort((a, b) => {
      if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
      if (b.executionAverage !== a.executionAverage) return b.executionAverage - a.executionAverage;
      const ta = new Date(a.submittedAt || 0).getTime();
      const tb = new Date(b.submittedAt || 0).getTime();
      return ta - tb;
    });

    const rankings = [];
    let rank = 1;
    for (const t of eligible) {
      rankings.push({
        team: t.team,
        rank: rank++,
        designAverage: roundHalfUp2(t.designAverage),
        executionAverage: roundHalfUp2(t.executionAverage),
        impactAverage: roundHalfUp2(t.impactAverage),
        finalScore: roundHalfUp2(t.finalScore),
        qualified: true,
        exclusionReason: null
      });
    }

    for (const t of teamResults) {
      if (!t.qualified) {
        rankings.push({
          team: t.team,
          rank: null,
          designAverage: null,
          executionAverage: null,
          impactAverage: null,
          finalScore: null,
          qualified: false,
          exclusionReason: t.exclusionReason
        });
      }
    }

    const publication = await ResultPublication.create([{
      competition: competitionId,
      version,
      rankings,
      publishedAt: new Date(),
      publishedBy: req.user.userId,
      firstPublishedAt: firstPublishedAt || new Date()
    }], { session });

    const pubDoc = publication[0];

    await AuditTrail.create([{
      event: competitionId,
      actionType: "ResultsPublished",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: null,
      afterValues: {
        version,
        publicationId: pubDoc._id,
        rankedTeams: eligible.length,
        firstPublishedAt: pubDoc.firstPublishedAt
      }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    const populated = await ResultPublication.findById(pubDoc._id)
      .populate("rankings.team", "name")
      .populate("publishedBy", "name email");

    try {
      for (const t of eligible) {
        const team = await Team.findById(t.team).populate("members.user", "name email");
        for (const m of team.members) {
          if (m.status === "accepted") {
            await notifyRegistrationDecision(
              m.user._id.toString(),
              competition,
              "Confirmation",
              team.name,
              null,
              t.team
            );
          }
        }
      }
    } catch (notifyErr) {
      console.error("Notification failed:", notifyErr.message);
    }

    return res.status(201).json({
      message: "Results published successfully.",
      publication: populated
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Result publication failed: " + error.message });
  }
};

const getPublications = async (req, res) => {
  try {
    const { competitionId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    const publications = await ResultPublication.find({ competition: competitionId })
      .populate("rankings.team", "name")
      .populate("publishedBy", "name email")
      .sort({ version: -1 });

    return res.status(200).json({ publications });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load publications: " + error.message });
  }
};

const getPublicationByVersion = async (req, res) => {
  try {
    const { competitionId, version } = req.params;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    const publication = await ResultPublication.findOne({
      competition: competitionId,
      version: parseInt(version, 10)
    })
      .populate("rankings.team", "name")
      .populate("publishedBy", "name email");

    if (!publication) {
      return res.status(404).json({ message: "Publication not found." });
    }

    return res.status(200).json({ publication });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load publication: " + error.message });
  }
};

module.exports = {
  publishResults,
  getPublications,
  getPublicationByVersion
};
