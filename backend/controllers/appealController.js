
const Appeal = require("../models/Appeal");
const ResultPublication = require("../models/ResultPublication");
const Team = require("../models/Team");
const Event = require("../models/Event");
const Evaluation = require("../models/Evaluation");
const Festival = require("../models/Festival");
const mongoose = require("mongoose");
const AuditTrail = require("../models/AuditTrail");

const submitAppeal = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Only participants can submit appeals." });
    }

    const { competitionId, criterion, grounds } = req.body;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    if (!criterion || !["Design", "Execution", "Impact"].includes(criterion)) {
      return res.status(400).json({ message: "Criterion must be Design, Execution, or Impact." });
    }

    if (!grounds || !grounds.trim()) {
      return res.status(400).json({ message: "Written grounds are required." });
    }

    const team = await Team.findOne({
      competition: competitionId,
      captain: req.user.userId,
      "members.user": req.user.userId,
      "members.status": "accepted"
    });

    if (!team) {
      return res.status(403).json({ message: "Only the team captain can submit an appeal for this competition." });
    }

    const competition = await Event.findById(competitionId);
    if (!competition) {
      return res.status(404).json({ message: "Competition not found." });
    }

    const firstPublication = await ResultPublication.findOne({ competition: competitionId }).sort({ version: 1 });
    if (!firstPublication) {
      return res.status(400).json({ message: "No published results to appeal against." });
    }

    const existingAppeal = await Appeal.findOne({
      competition: competitionId,
      team: team._id,
      criterion
    });

    if (existingAppeal) {
      return res.status(409).json({ message: "An appeal for this criterion already exists for this team." });
    }

    const festival = await Festival.findOne();
    const festivalClock = festival ? festival.festivalClock : new Date();

    const windowStart = firstPublication.firstPublishedAt || firstPublication.publishedAt;
    const windowEnd = new Date(windowStart.getTime() + 18 * 60 * 60 * 1000);

    if (festivalClock < windowStart) {
      return res.status(400).json({ message: "Appeal window has not opened yet." });
    }

    if (festivalClock >= windowEnd) {
      return res.status(400).json({ message: "Appeal window has closed." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const appeal = await Appeal.create([{
      competition: competitionId,
      team: team._id,
      captain: req.user.userId,
      criterion,
      grounds: grounds.trim(),
      status: "Pending",
      windowStart,
      windowEnd,
      publicationVersion: firstPublication.version
    }], { session });

    const appealDoc = appeal[0];

    await AuditTrail.create([{
      event: competitionId,
      actionType: "AppealSubmitted",
      actor: req.user.userId,
      festivalTimestamp: festivalClock,
      beforeValues: null,
      afterValues: {
        appealId: appealDoc._id,
        team: team._id,
        criterion,
        windowStart,
        windowEnd
      }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      message: "Appeal submitted successfully.",
      appeal: {
        id: appealDoc._id,
        criterion,
        status: appealDoc.status,
        windowStart: appealDoc.windowStart,
        windowEnd: appealDoc.windowEnd
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Appeal submission failed: " + error.message });
  }
};

const decideAppeal = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can decide appeals." });
    }

    const { appealId } = req.params;
    const { decision, reasons, certifiedScore } = req.body;

    if (!decision || !["Accepted", "Rejected"].includes(decision)) {
      return res.status(400).json({ message: "Decision must be Accepted or Rejected." });
    }

    if (!reasons || !reasons.trim()) {
      return res.status(400).json({ message: "Written reasons are required." });
    }

    if (!mongoose.Types.ObjectId.isValid(appealId)) {
      return res.status(400).json({ message: "Invalid appeal ID." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const appeal = await Appeal.findById(appealId).session(session);
    if (!appeal) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Appeal not found." });
    }

    if (appeal.status !== "Pending") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Appeal has already been decided." });
    }

    const competition = await Event.findById(appeal.competition).session(session);
    if (!competition) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Competition not found." });
    }

    const festival = await Festival.findOne().session(session);
    const festivalClock = festival ? festival.festivalClock : new Date();

    const currentPublication = await ResultPublication.findOne({ competition: appeal.competition })
      .sort({ version: -1 }).session(session);

    if (!currentPublication) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "No current publication found." });
    }

    if (appeal.publicationVersion !== currentPublication.version) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        message: "This appeal was filed against a superseded ranking. A fresh review against the current version is required.",
        currentVersion: currentPublication.version,
        appealVersion: appeal.publicationVersion
      });
    }

    const beforeValues = {
      appealStatus: appeal.status,
      publicationVersion: currentPublication.version
    };

    appeal.status = decision;
    appeal.decisionBy = req.user.userId;
    appeal.decisionAt = new Date();
    appeal.decisionReasons = reasons.trim();

    if (decision === "Accepted") {
      if (certifiedScore === undefined || !Number.isInteger(certifiedScore) || certifiedScore < 0 || certifiedScore > 100) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ message: "Certified score must be a whole number between 0 and 100." });
      }
      appeal.certifiedScore = certifiedScore;

      const team = await Team.findById(appeal.team).session(session);
      if (!team) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({ message: "Team not found." });
      }

      const newVersion = currentPublication.version + 1;
      const rankings = currentPublication.rankings.map(r => {
        if (r.team.toString() === appeal.team.toString()) {
          let newFinalScore = r.finalScore;
          if (appeal.criterion === "Design") {
            newFinalScore = (certifiedScore * 0.20) + (r.executionAverage * 0.45) + (r.impactAverage * 0.35);
          } else if (appeal.criterion === "Execution") {
            newFinalScore = (r.designAverage * 0.20) + (certifiedScore * 0.45) + (r.impactAverage * 0.35);
          } else if (appeal.criterion === "Impact") {
            newFinalScore = (r.designAverage * 0.20) + (r.executionAverage * 0.45) + (certifiedScore * 0.35);
          }
          return {
            ...r,
            finalScore: Math.round((newFinalScore + 1e-9) * 100) / 100,
            [appeal.criterion.toLowerCase() + "Average"]: certifiedScore
          };
        }
        return r;
      });

      rankings.sort((a, b) => {
        if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
        return 0;
      });

      let rank = 1;
      for (const r of rankings) {
        if (r.rank !== null) {
          r.rank = rank++;
        }
      }

      await ResultPublication.create([{
        competition: appeal.competition,
        version: newVersion,
        rankings,
        publishedAt: new Date(),
        publishedBy: req.user.userId,
        firstPublishedAt: currentPublication.firstPublishedAt
      }], { session });

      appeal.publicationVersion = newVersion;
    }

    await appeal.save({ session });

    const afterValues = {
      appealStatus: appeal.status,
      decisionReasons: appeal.decisionReasons,
      certifiedScore: appeal.certifiedScore,
      publicationVersion: appeal.publicationVersion
    };

    await AuditTrail.create([{
      event: appeal.competition,
      actionType: "AppealDecided",
      actor: req.user.userId,
      festivalTimestamp: festivalClock,
      beforeValues,
      afterValues
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({
      message: `Appeal ${decision.toLowerCase()}.`,
      appeal: {
        id: appeal._id,
        status: appeal.status,
        reasons: appeal.decisionReasons,
        certifiedScore: appeal.certifiedScore,
        decidedAt: appeal.decisionAt
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Appeal decision failed: " + error.message });
  }
};

const getAppeals = async (req, res) => {
  try {
    const { competitionId } = req.query;
    const filter = {};

    if (req.user.role === "Participant") {
      filter.captain = req.user.userId;
    }
    if (competitionId) filter.competition = competitionId;

    const appeals = await Appeal.find(filter)
      .populate("team", "name")
      .populate("captain", "name email")
      .populate("competition", "code title")
      .sort({ createdAt: -1 });

    return res.status(200).json({ appeals });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load appeals: " + error.message });
  }
};

const getMyAppeals = async (req, res) => {
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Participants only." });
    }

    const appeals = await Appeal.find({ captain: req.user.userId })
      .populate("team", "name")
      .populate("competition", "code title")
      .sort({ createdAt: -1 });

    return res.status(200).json({ appeals });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load appeals: " + error.message });
  }
};

module.exports = {
  submitAppeal,
  decideAppeal,
  getAppeals,
  getMyAppeals
};
