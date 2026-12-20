
const JudgeAssignment = require("../models/JudgeAssignment");
const SessionAllocation = require("../models/SessionAllocation");
const Event = require("../models/Event");
const User = require("../models/User");
const mongoose = require("mongoose");
const AuditTrail = require("../models/AuditTrail");
const { sessionsOverlap } = require("../services/schedulingService");

const assignJudges = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({ message: "Only organizers can assign judges." });
    }

    const { competitionId } = req.params;
    const { judgeIds } = req.body;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    if (!judgeIds || !Array.isArray(judgeIds) || judgeIds.length !== 3) {
      return res.status(400).json({ message: "Exactly 3 judge IDs are required." });
    }

    for (const id of judgeIds) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: "Invalid judge ID." });
      }
    }

    const uniqueIds = [...new Set(judgeIds.map(id => id.toString()))];
    if (uniqueIds.length !== 3) {
      return res.status(400).json({ message: "Judges must be distinct." });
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
      return res.status(400).json({ message: "Judges can only be assigned to competitions." });
    }

    if (competition.organizer.toString() !== req.user.userId) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ message: "You can only assign judges to your own competitions." });
    }

    const allocation = await SessionAllocation.findOne({ event: competition._id }).session(session);
    if (!allocation) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Competition has no session allocation." });
    }

    const existingAssignments = await JudgeAssignment.find({
      competition: competition._id
    }).session(session);

    if (existingAssignments.length > 0) {
      const fixed = existingAssignments.some(a => a.fixed);
      if (fixed) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ message: "Judge assignments are already fixed." });
      }

      await JudgeAssignment.deleteMany({ competition: competition._id }).session(session);
    }

    const judges = await User.find({
      _id: { $in: judgeIds },
      role: "Judge"
    }).session(session);

    if (judges.length !== 3) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "All 3 IDs must be valid judges." });
    }

    // Serialize competing assignments for the same judge documents.
    for (const judgeId of [...uniqueIds].sort()) {
      await User.updateOne(
        { _id: judgeId, role: "Judge" },
        { $inc: { scheduleRevision: 1 } },
        { session }
      );
    }

    for (const judgeId of judgeIds) {
      const assignmentsForJudge = await JudgeAssignment.find({
        judge: judgeId,
        competition: { $ne: competition._id }
      }).populate("session").session(session);

      const conflict = assignmentsForJudge.find((assignment) => {
        const assignedSession = assignment.session;
        return assignedSession &&
          assignedSession.festivalDay === allocation.festivalDay &&
          sessionsOverlap(
            allocation.startTime,
            allocation.endTime,
            assignedSession.startTime,
            assignedSession.endTime
          );
      });

      if (conflict) {
        const conflictEvent = await Event.findById(conflict.competition).select("code title");
        await session.abortTransaction();
        session.endSession();
        return res.status(409).json({
          message: `Judge ${judgeId} already has an overlapping session for event ${conflictEvent ? conflictEvent.code : "Unknown"}.`,
          conflict: {
            type: "JudgeConflict",
            judge: judgeId,
            event: conflictEvent ? conflictEvent.code : "Unknown",
            startTime: conflict.session.startTime,
            endTime: conflict.session.endTime
          }
        });
      }
    }

    const assignments = [];
    for (const judgeId of judgeIds) {
      assignments.push({
        competition: competition._id,
        judge: judgeId,
        session: allocation._id,
        assignedAt: new Date(),
        fixed: false
      });
    }

    const created = await JudgeAssignment.create(assignments, { session });

    await AuditTrail.create([{
      event: competition._id,
      actionType: "JudgesAssigned",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: null,
      afterValues: {
        judgeIds,
        session: allocation._id,
        count: created.length
      }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    const populated = await JudgeAssignment.find({ competition: competition._id })
      .populate("judge", "name email")
      .populate("session")
      .sort({ createdAt: 1 });

    return res.status(201).json({
      message: "Judges assigned successfully.",
      assignments: populated
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    const concurrentWrite = error.code === 112 || error.code === 251 ||
      (typeof error.hasErrorLabel === "function" && error.hasErrorLabel("TransientTransactionError"));
    return res.status(concurrentWrite ? 409 : 500).json({
      message: concurrentWrite
        ? "A concurrent judge assignment changed the schedule. Refresh and retry."
        : "Judge assignment failed: " + error.message
    });
  }
};

const getMyAssignedCompetitions = async (req, res) => {
  try {
    if (req.user.role !== "Judge") {
      return res.status(403).json({ message: "Judges only." });
    }

    const assignments = await JudgeAssignment.find({ judge: req.user.userId })
      .populate("competition", "code title format status")
      .populate("session")
      .sort({ createdAt: -1 });

    return res.status(200).json({ assignments });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load assigned competitions: " + error.message });
  }
};

const getCompetitionJudges = async (req, res) => {
  try {
    const { competitionId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    const competition = await Event.findById(competitionId);
    if (!competition) {
      return res.status(404).json({ message: "Competition not found." });
    }

    if (
      competition.organizer.toString() !== req.user.userId &&
      req.user.role !== "Admin"
    ) {
      return res.status(403).json({ message: "You can only view judges for your own competitions." });
    }

    const assignments = await JudgeAssignment.find({ competition: competitionId })
      .populate("judge", "name email")
      .populate("session")
      .sort({ createdAt: 1 });

    return res.status(200).json({ assignments });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load competition judges: " + error.message });
  }
};

module.exports = {
  assignJudges,
  getMyAssignedCompetitions,
  getCompetitionJudges
};
