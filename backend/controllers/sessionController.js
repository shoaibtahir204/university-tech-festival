
const SessionAllocation = require("../models/SessionAllocation");
const Venue = require("../models/Venue");
const Event = require("../models/Event");
const Entry = require("../models/Entry");
const JudgeAssignment = require("../models/JudgeAssignment");
const Festival = require("../models/Festival");
const mongoose = require("mongoose");
const {
  notifyRegistrationDecision
} = require("../services/notificationService");
const AuditTrail = require("../models/AuditTrail");

const TIME_SLOT_REGEX = /^([0-1]?[0-9]|2[0-3]):(00|30)$/;

const isValidTimeSlot = (time) => TIME_SLOT_REGEX.test(time);

const timeToMinutes = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

const parsePKTime = (isoString) => {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return null;
  const pkOffset = 5 * 60;
  const localMinutes = d.getUTCMinutes() + d.getUTCHours() * 60 + pkOffset;
  const h = Math.floor(localMinutes / 60) % 24;
  const m = localMinutes % 60;
  return { h, m };
};

const validateSessionTime = (startTime, endTime) => {
  if (!isValidTimeSlot(startTime) || !isValidTimeSlot(endTime)) {
    return "Start and end times must be on the hour or half hour.";
  }

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);

  if (startMin < 9 * 60 || endMin > 18 * 60) {
    return "Sessions must be between 09:00 and 18:00 Pakistan time.";
  }

  if (endMin <= startMin) {
    return "Session duration must be positive.";
  }

  return null;
};

const sessionsOverlap = (aStart, aEnd, bStart, bEnd) => {
  const aS = timeToMinutes(aStart);
  const aE = timeToMinutes(aEnd);
  const bS = timeToMinutes(bStart);
  const bE = timeToMinutes(bEnd);
  return aS < bE && bS < aE;
};

const allocateSession = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({ message: "Only organizers can schedule events." });
    }

    const { eventId, venueId, festivalDay, startTime, endTime } = req.body;

    if (!eventId || !venueId || !festivalDay || !startTime || !endTime) {
      return res.status(400).json({ message: "All scheduling fields are required." });
    }

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID." });
    }
    if (!mongoose.Types.ObjectId.isValid(venueId)) {
      return res.status(400).json({ message: "Invalid venue ID." });
    }

    const timeError = validateSessionTime(startTime, endTime);
    if (timeError) {
      return res.status(400).json({ message: timeError });
    }

    const festival = await Festival.findOne();
    if (!festival) {
      return res.status(404).json({ message: "Festival has not been configured yet." });
    }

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
      return res.status(403).json({ message: "You can only schedule your own events." });
    }

    if (event.status !== "Published") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Only published events can be scheduled." });
    }

    const venue = await Venue.findById(venueId).session(session);
    if (!venue) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Venue not found." });
    }

    const existing = await SessionAllocation.findOne({ event: event._id }).session(session);
    const isFirstAllocation = !existing;

    if (existing) {
      if (existing.version !== parseInt(req.body.version, 10)) {
        await session.abortTransaction();
        session.endSession();
        return res.status(409).json({
          message: "Stale session version. Please refresh and retrieve the latest allocation.",
          currentVersion: existing.version
        });
      }
    }

    if (festivalDay < 1 || festivalDay > 3 || !Number.isInteger(festivalDay)) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Festival day must be 1, 2, or 3." });
    }

    const venueConflict = await SessionAllocation.findOne({
      venue: venueId,
      festivalDay,
      $and: [
        { startTime: { $lt: endTime } },
        { endTime: { $gt: startTime } }
      ]
    }).session(session);

    if (venueConflict) {
      const conflictingEvent = await Event.findById(venueConflict.event).select("code title");
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({
        message: "Venue already has a scheduled session at this time.",
        conflict: {
          type: "VenueConflict",
          event: conflictingEvent ? conflictingEvent.code : "Unknown",
          startTime: venueConflict.startTime,
          endTime: venueConflict.endTime
        }
      });
    }

    if (isFirstAllocation) {
      const confirmedEntries = await Entry.find({
        event: event._id,
        status: "Confirmed"
      }).populate("members.user", "_id").session(session).lean();

      const memberUserIds = new Set();
      for (const e of confirmedEntries) {
        for (const m of e.members) {
          memberUserIds.add(m.user._id.toString());
        }
      }

      const participantAllocations = await SessionAllocation.find({
        event: { $ne: event._id }
      }).session(session).lean();

      for (const alloc of participantAllocations) {
        if (!sessionsOverlap(startTime, endTime, alloc.startTime, alloc.endTime)) continue;
        if (alloc.festivalDay !== festivalDay) continue;

        const allocEntries = await Entry.find({
          event: alloc.event,
          status: "Confirmed"
        }).populate("members.user", "_id").session(session).lean();

        for (const e of allocEntries) {
          for (const m of e.members) {
            if (memberUserIds.has(m.user._id.toString())) {
              await session.abortTransaction();
              session.endSession();
              const ev = await Event.findById(alloc.event).select("code title");
              return res.status(409).json({
                message: "A confirmed participant cannot attend overlapping sessions.",
                conflict: {
                  type: "ParticipantConflict",
                  user: m.user._id.toString(),
                  event: ev ? ev.code : "Unknown",
                  startTime: alloc.startTime,
                  endTime: alloc.endTime
                }
              });
            }
          }
        }
      }
    }

    if (existing) {
      existing.venue = venueId;
      existing.festivalDay = festivalDay;
      existing.startTime = startTime;
      existing.endTime = endTime;
      existing.version = existing.version + 1;
      await existing.save({ session });

      await AuditTrail.create([{
        event: event._id,
        actionType: "SessionRescheduled",
        actor: req.user.userId,
        festivalTimestamp: new Date(),
        beforeValues: null,
        afterValues: { venueId, festivalDay, startTime, endTime, version: existing.version }
      }], { session });

      await session.commitTransaction();
      session.endSession();

      const updated = await SessionAllocation.findById(existing._id)
        .populate("venue", "code name seats")
        .populate("event", "code title format");

      return res.status(200).json({
        message: "Event rescheduled successfully.",
        allocation: updated
      });
    }

    const allocation = await SessionAllocation.create([{
      event: event._id,
      venue: venueId,
      festivalDay,
      startTime,
      endTime,
      version: 1
    }], { session });

    const allocDoc = allocation[0];

    await AuditTrail.create([{
      event: event._id,
      actionType: "SessionAllocated",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: null,
      afterValues: { venueId, festivalDay, startTime, endTime, version: 1 }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    const saved = await SessionAllocation.findById(allocDoc._id)
      .populate("venue", "code name seats")
      .populate("event", "code title format");

    try {
      const confirmedEntries = await Entry.find({
        event: event._id,
        status: "Confirmed"
      }).populate("members.user", "name email").lean();

      for (const entry of confirmedEntries) {
        for (const m of entry.members) {
          await notifyRegistrationDecision(
            m.user._id.toString(),
            event,
            "Confirmed",
            entry.team ? undefined : null,
            entry._id,
            entry.team
          );
        }
      }
    } catch (notifyErr) {
      console.error("Notification failed:", notifyErr.message);
    }

    return res.status(201).json({
      message: isFirstAllocation ? "Event scheduled successfully." : "Event rescheduled successfully.",
      allocation: saved
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Scheduling failed: " + error.message });
  }
};

const getAllocation = async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID." });
    }

    const allocation = await SessionAllocation.findOne({ event: eventId })
      .populate("venue", "code name seats")
      .populate("event", "code title format organizer");

    if (!allocation) {
      return res.status(404).json({ message: "No session allocation found for this event." });
    }

    const isOwner = allocation.event.organizer.toString() === req.user.userId;
    const isAdmin = req.user.role === "Admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: "You are not authorized to view this allocation." });
    }

    return res.status(200).json({ allocation });
  } catch (error) {
    return res.status(500).json({ message: "Failed to retrieve allocation: " + error.message });
  }
};

const getOrganizerAllocations = async (req, res) => {
  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({ message: "Only organizers can view allocations." });
    }

    const allocations = await SessionAllocation.find({})
      .populate("venue", "code name seats")
      .populate("event", "code title format organizer status")
      .sort({ festivalDay: 1, startTime: 1 });

    const owned = allocations.filter(
      (a) => a.event && a.event.organizer && a.event.organizer.toString() === req.user.userId
    );

    return res.status(200).json({ allocations: owned });
  } catch (error) {
    return res.status(500).json({ message: "Failed to retrieve allocations: " + error.message });
  }
};

const getAllAllocations = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can view all allocations." });
    }

    const allocations = await SessionAllocation.find({})
      .populate("venue", "code name seats")
      .populate("event", "code title format organizer status")
      .sort({ festivalDay: 1, startTime: 1 });

    return res.status(200).json({ allocations });
  } catch (error) {
    return res.status(500).json({ message: "Failed to retrieve allocations: " + error.message });
  }
};

module.exports = {
  allocateSession,
  getAllocation,
  getOrganizerAllocations,
  getAllAllocations,
  validateSessionTime,
  sessionsOverlap
};
