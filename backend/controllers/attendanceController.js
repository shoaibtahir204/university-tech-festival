
const Attendance = require("../models/Attendance");
const SessionAllocation = require("../models/SessionAllocation");
const Entry = require("../models/Entry");
const Invoice = require("../models/Invoice");
const Event = require("../models/Event");
const Festival = require("../models/Festival");
const mongoose = require("mongoose");
const AuditTrail = require("../models/AuditTrail");

const openAttendance = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({ message: "Only organizers can open attendance." });
    }

    const { eventId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID." });
    }

    const festival = await Festival.findOne();
    if (!festival) {
      return res.status(404).json({ message: "Festival not configured." });
    }

    const festivalClock = festival.festivalClock;

    session = await mongoose.startSession();
    session.startTransaction();

    const event = await Event.findById(eventId).session(session);
    if (!event) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Event not found." });
    }

    if (event.organizer.toString() !== req.user.userId) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ message: "You can only open attendance for your own events." });
    }

    if (event.status !== "Published") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Event must be published." });
    }

    if (festivalClock < event.closingAt) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Attendance can only be opened after registration closes." });
    }

    const allocation = await SessionAllocation.findOne({ event: event._id }).session(session);
    if (!allocation) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Event has no session allocation." });
    }

    const existing = await Attendance.findOne({ event: event._id }).session(session);
    if (existing) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Attendance has already been opened for this event." });
    }

    const confirmedEntries = await Entry.find({
      event: event._id,
      status: "Confirmed"
    }).session(session).lean();

    const roster = [];
    for (const entry of confirmedEntries) {
      for (const m of entry.members) {
        roster.push({
          user: m.user._id,
          decision: null,
          decidedAt: null,
          decidedBy: null
        });
      }
    }

    const attendance = await Attendance.create([{
      event: event._id,
      session: allocation._id,
      venue: allocation.venue,
      festivalDay: allocation.festivalDay,
      startTime: allocation.startTime,
      endTime: allocation.endTime,
      roster,
      openedAt: new Date(),
      openedBy: req.user.userId,
      status: "Open"
    }], { session });

    const attendanceDoc = attendance[0];

    await AuditTrail.create([{
      event: event._id,
      actionType: "AttendanceOpened",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: null,
      afterValues: {
        venue: allocation.venue,
        session: allocation._id,
        festivalDay: allocation.festivalDay,
        startTime: allocation.startTime,
        endTime: allocation.endTime,
        rosterSize: roster.length
      }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    const saved = await Attendance.findById(attendanceDoc._id)
      .populate("venue", "code name seats")
      .populate("session")
      .populate("roster.user", "name email division");

    return res.status(201).json({
      message: "Attendance opened successfully.",
      attendance: saved
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Failed to open attendance: " + error.message });
  }
};

const markAttendance = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({ message: "Only organizers can mark attendance." });
    }

    const { attendanceId } = req.params;
    const { decisions } = req.body;

    if (!mongoose.Types.ObjectId.isValid(attendanceId)) {
      return res.status(400).json({ message: "Invalid attendance ID." });
    }

    if (!decisions || !Array.isArray(decisions) || decisions.length === 0) {
      return res.status(400).json({ message: "Decisions are required." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const attendance = await Attendance.findById(attendanceId).session(session);
    if (!attendance) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Attendance record not found." });
    }

    const event = await Event.findById(attendance.event).session(session);
    if (!event) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Event not found." });
    }

    if (event.organizer.toString() !== req.user.userId) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ message: "You can only mark attendance for your own events." });
    }

    if (attendance.status === "Finalized") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Attendance is already finalized and cannot be edited." });
    }

    for (const d of decisions) {
      if (!d.userId || !d.decision) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ message: "Each decision requires a user ID and decision (Present/Absent)." });
      }

      if (!["Present", "Absent"].includes(d.decision)) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ message: "Decision must be Present or Absent." });
      }

      const rosterIndex = attendance.roster.findIndex(
        r => r.user.toString() === d.userId
      );

      if (rosterIndex === -1) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({ message: `User ${d.userId} is not on the attendance roster.` });
      }

      const rosterEntry = attendance.roster[rosterIndex];

      if (d.decision === "Present") {
        const entry = await Entry.findOne({
          event: event._id,
          status: "Confirmed",
          "members.user": rosterEntry.user
        }).session(session);

        if (!entry) {
          await session.abortTransaction();
          session.endSession();
          return res.status(400).json({ message: `User ${d.userId} has no confirmed entry for this event.` });
        }

        const invoice = await Invoice.findOne({ entry: entry._id }).session(session);
        if (!invoice || invoice.status !== "Settled") {
          await session.abortTransaction();
          session.endSession();
          return res.status(400).json({
            message: `User ${d.userId} cannot be marked present: invoice not fully settled.`
          });
        }
      }

      attendance.roster[rosterIndex].decision = d.decision;
      attendance.roster[rosterIndex].decidedAt = new Date();
      attendance.roster[rosterIndex].decidedBy = req.user.userId;
    }

    await attendance.save({ session });

    await AuditTrail.create([{
      event: event._id,
      actionType: "AttendanceMarked",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: null,
      afterValues: { decisions }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    const saved = await Attendance.findById(attendance._id)
      .populate("roster.user", "name email division");

    return res.status(200).json({
      message: "Attendance decisions recorded successfully.",
      attendance: saved
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Failed to mark attendance: " + error.message });
  }
};

const finalizeAttendance = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({ message: "Only organizers can finalize attendance." });
    }

    const { attendanceId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(attendanceId)) {
      return res.status(400).json({ message: "Invalid attendance ID." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const attendance = await Attendance.findById(attendanceId).session(session);
    if (!attendance) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Attendance record not found." });
    }

    const event = await Event.findById(attendance.event).session(session);
    if (!event) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Event not found." });
    }

    if (event.organizer.toString() !== req.user.userId) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ message: "You can only finalize attendance for your own events." });
    }

    if (attendance.status === "Finalized") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Attendance is already finalized." });
    }

    const pending = attendance.roster.filter(r => r.decision === null);
    if (pending.length > 0) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        message: `Attendance cannot be finalized. ${pending.length} member(s) still need a decision.`
      });
    }

    attendance.status = "Finalized";
    attendance.finalizedAt = new Date();
    attendance.finalizedBy = req.user.userId;
    await attendance.save({ session });

    await AuditTrail.create([{
      event: event._id,
      actionType: "AttendanceFinalized",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: null,
      afterValues: { finalizedAt: attendance.finalizedAt }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({
      message: "Attendance finalized successfully.",
      attendance: {
        id: attendance._id,
        status: attendance.status,
        finalizedAt: attendance.finalizedAt
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Failed to finalize attendance: " + error.message });
  }
};

const getAttendance = async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID." });
    }

    const attendance = await Attendance.findOne({ event: eventId })
      .populate("venue", "code name seats")
      .populate("session")
      .populate("roster.user", "name email division");

    if (!attendance) {
      return res.status(404).json({ message: "Attendance not found for this event." });
    }

    const isOrganizer =
      req.user.role === "Organizer" &&
      attendance.event &&
      attendance.event.organizer &&
      attendance.event.organizer.toString() === req.user.userId;
    const isAdmin = req.user.role === "Admin";

    if (!isOrganizer && !isAdmin) {
      return res.status(403).json({ message: "You are not authorized to view this attendance." });
    }

    return res.status(200).json({ attendance });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load attendance: " + error.message });
  }
};

module.exports = {
  openAttendance,
  markAttendance,
  finalizeAttendance,
  getAttendance
};
