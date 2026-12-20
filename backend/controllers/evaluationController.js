
const Evaluation = require("../models/Evaluation");
const JudgeAssignment = require("../models/JudgeAssignment");
const Team = require("../models/Team");
const Event = require("../models/Event");
const Attendance = require("../models/Attendance");
const Festival = require("../models/Festival");
const mongoose = require("mongoose");
const AuditTrail = require("../models/AuditTrail");

const isIntegerScore = (v) => Number.isInteger(v) && v >= 0 && v <= 100;

const saveDraft = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Judge") {
      return res.status(403).json({ message: "Judges only." });
    }

    const { competitionId, teamId, design, execution, impact } = req.body;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }
    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: "Invalid team ID." });
    }

    const assignment = await JudgeAssignment.findOne({
      competition: competitionId,
      judge: req.user.userId
    });

    if (!assignment) {
      return res.status(403).json({ message: "You are not assigned to this competition." });
    }

    const team = await Team.findById(teamId);
    if (!team || team.competition.toString() !== competitionId) {
      return res.status(404).json({ message: "Team not found in this competition." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const existing = await Evaluation.findOne({
      competition: competitionId,
      team: teamId,
      judge: req.user.userId
    }).session(session);

    let evalDoc;
    if (existing) {
      existing.lastDraftAt = new Date();
      if (design !== undefined) existing.design = isIntegerScore(design) ? design : existing.design;
      if (execution !== undefined) existing.execution = isIntegerScore(execution) ? execution : existing.execution;
      if (impact !== undefined) existing.impact = isIntegerScore(impact) ? impact : existing.impact;
      existing.isDraft = true;
      existing.submittedAt = null;
      await existing.save({ session });
      evalDoc = existing;
    } else {
      evalDoc = await Evaluation.create([{
        competition: competitionId,
        team: teamId,
        judge: req.user.userId,
        design: isIntegerScore(design) ? design : null,
        execution: isIntegerScore(execution) ? execution : null,
        impact: isIntegerScore(impact) ? impact : null,
        version: 1,
        isDraft: true,
        lastDraftAt: new Date()
      }], { session });
      evalDoc = evalDoc[0];
    }

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({
      message: "Draft saved.",
      evaluation: {
        id: evalDoc._id,
        design: evalDoc.design,
        execution: evalDoc.execution,
        impact: evalDoc.impact,
        isDraft: evalDoc.isDraft,
        version: evalDoc.version,
        lastDraftAt: evalDoc.lastDraftAt
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Draft save failed: " + error.message });
  }
};

const submitEvaluation = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Judge") {
      return res.status(403).json({ message: "Judges only." });
    }

    const { competitionId, teamId, design, execution, impact } = req.body;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }
    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: "Invalid team ID." });
    }

    if (!isIntegerScore(design) || !isIntegerScore(execution) || !isIntegerScore(impact)) {
      return res.status(400).json({ message: "Design, Execution and Impact scores are required (0-100 whole numbers)." });
    }

    const assignment = await JudgeAssignment.findOne({
      competition: competitionId,
      judge: req.user.userId
    });

    if (!assignment) {
      return res.status(403).json({ message: "You are not assigned to this competition." });
    }

    if (assignment.fixed) {
      return res.status(400).json({ message: "Judge assignments are fixed; evaluations cannot be submitted." });
    }

    const attendance = await Attendance.findOne({
      event: competitionId,
      status: "Finalized"
    });

    if (!attendance) {
      return res.status(400).json({ message: "Attendance must be finalized before evaluations can be submitted." });
    }

    const team = await Team.findById(teamId);
    if (!team || team.competition.toString() !== competitionId) {
      return res.status(404).json({ message: "Team not found in this competition." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const existing = await Evaluation.findOne({
      competition: competitionId,
      team: teamId,
      judge: req.user.userId
    }).session(session);

    const festival = await Festival.findOne().session(session);
    const festivalTimestamp = festival ? festival.festivalClock : new Date();

    let evalDoc;
    if (existing) {
      if (!existing.isDraft && existing.submittedAt) {
        const newVersion = existing.version + 1;
        evalDoc = await Evaluation.create([{
          competition: competitionId,
          team: teamId,
          judge: req.user.userId,
          design,
          execution,
          impact,
          version: newVersion,
          isDraft: false,
          submittedAt: new Date()
        }], { session });
      } else {
        existing.design = design;
        existing.execution = execution;
        existing.impact = impact;
        existing.isDraft = false;
        existing.submittedAt = new Date();
        existing.version = existing.version || 1;
        await existing.save({ session });
        evalDoc = existing;
      }
    } else {
      evalDoc = await Evaluation.create([{
        competition: competitionId,
        team: teamId,
        judge: req.user.userId,
        design,
        execution,
        impact,
        version: 1,
        isDraft: false,
        submittedAt: new Date()
      }], { session });
      evalDoc = evalDoc[0];
    }

    await AuditTrail.create([{
      event: competitionId,
      actionType: "EvaluationSubmitted",
      actor: req.user.userId,
      festivalTimestamp,
      beforeValues: null,
      afterValues: {
        team: teamId,
        judge: req.user.userId,
        design,
        execution,
        impact,
        version: evalDoc.version
      }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({
      message: "Evaluation submitted successfully.",
      evaluation: {
        id: evalDoc._id,
        design: evalDoc.design,
        execution: evalDoc.execution,
        impact: evalDoc.impact,
        version: evalDoc.version,
        submittedAt: evalDoc.submittedAt
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Evaluation submission failed: " + error.message });
  }
};

const getMyEvaluations = async (req, res) => {
  try {
    if (req.user.role !== "Judge") {
      return res.status(403).json({ message: "Judges only." });
    }

    const { competitionId } = req.query;
    const filter = { judge: req.user.userId };
    if (competitionId) filter.competition = competitionId;

    const evaluations = await Evaluation.find(filter)
      .populate("team", "name")
      .populate("competition", "code title")
      .sort({ submittedAt: -1, lastDraftAt: -1 });

    return res.status(200).json({ evaluations });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load evaluations: " + error.message });
  }
};

const getEvaluationHistory = async (req, res) => {
  try {
    if (req.user.role !== "Judge") {
      return res.status(403).json({ message: "Judges only." });
    }

    const { teamId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: "Invalid team ID." });
    }

    const evaluations = await Evaluation.find({
      team: teamId,
      judge: req.user.userId,
      isDraft: false
    })
      .sort({ version: 1 });

    return res.status(200).json({ evaluations });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load evaluation history: " + error.message });
  }
};

const getEvaluationProgress = async (req, res) => {
  try {
    if (req.user.role !== "Judge") {
      return res.status(403).json({ message: "Judges only." });
    }

    const { competitionId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    const teams = await Team.find({ competition: competitionId }).select("_id name");
    const teamIds = teams.map(t => t._id);

    const submitted = await Evaluation.countDocuments({
      competition: competitionId,
      team: { $in: teamIds },
      judge: req.user.userId,
      isDraft: false
    });

    return res.status(200).json({
      totalTeams: teams.length,
      submittedCount: submitted,
      remaining: teams.length - submitted,
      teams: teams.map(t => ({
        id: t._id,
        name: t.name
      }))
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load evaluation progress: " + error.message });
  }
};

module.exports = {
  saveDraft,
  submitEvaluation,
  getMyEvaluations,
  getEvaluationHistory,
  getEvaluationProgress
};
