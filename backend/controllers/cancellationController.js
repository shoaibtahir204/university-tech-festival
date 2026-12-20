
const Cancellation = require("../models/Cancellation");
const Event = require("../models/Event");
const Entry = require("../models/Entry");
const SessionAllocation = require("../models/SessionAllocation");
const JudgeAssignment = require("../models/JudgeAssignment");
const TeamInvitation = require("../models/TeamInvitation");
const Team = require("../models/Team");
const Invoice = require("../models/Invoice");
const Payment = require("../models/Payment");
const RefundInstallment = require("../models/RefundInstallment");
const Attendance = require("../models/Attendance");
const Festival = require("../models/Festival");
const mongoose = require("mongoose");
const AuditTrail = require("../models/AuditTrail");
const { notifyWithdrawal } = require("../services/notificationService");
const { settleGlobalWaitingList } = require("../controllers/registrationController");

const cancelEvent = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can cancel events." });
    }

    const { eventId } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const event = await Event.findById(eventId).session(session);
    if (!event) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Event not found." });
    }

    if (event.status !== "Published") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Only published events can be canceled." });
    }

    const existingCancellation = await Cancellation.findOne({ event: event._id }).session(session);
    if (existingCancellation) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "This event is already canceled." });
    }

    const attendance = await Attendance.findOne({ event: event._id }).session(session);
    if (attendance && attendance.status !== "Open") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Cannot cancel event after attendance has been finalized." });
    }

    const festival = await Festival.findOne().session(session);
    const festivalClock = festival ? festival.festivalClock : new Date();

    const beforeValues = {
      status: event.status,
      seats: null
    };

    const allocation = await SessionAllocation.findOne({ event: event._id }).session(session);
    if (allocation) {
      await SessionAllocation.findByIdAndDelete(allocation._id).session(session);
    }

    await JudgeAssignment.deleteMany({ competition: event._id }).session(session);

    await TeamInvitation.updateMany(
      { competition: event._id, status: "Pending" },
      { $set: { status: "Expired", expiredAt: new Date(), respondedAt: new Date() } },
      { session }
    );

    const activeEntries = await Entry.find({
      event: event._id,
      status: { $in: ["Confirmed", "Waiting"] }
    }).session(session);

    for (const entry of activeEntries) {
      entry.status = "Withdrawn";
      entry.withdrawnAt = new Date();
      entry.withdrawalReason = reason || "Event canceled by administrator.";
      entry.blockingMembers = [];
      await entry.save({ session });

      if (entry.format === "Competition" && entry.team) {
        await Team.findByIdAndUpdate(entry.team, {
          $set: { status: "Unlocked", entry: null }
        }, { session });
      }
    }

    const cancellation = await Cancellation.create([{
      event: event._id,
      canceledBy: req.user.userId,
      canceledAt: new Date(),
      reason: reason || null,
      publicRecord: `Event ${event.code} (${event.title}) has been canceled.`
    }], { session });

    const cancelDoc = cancellation[0];

    const afterValues = {
      status: "Canceled",
      reason: cancelDoc.reason,
      canceledAt: cancelDoc.canceledAt
    };

    await AuditTrail.create([{
      event: event._id,
      actionType: "EventCanceled",
      actor: req.user.userId,
      festivalTimestamp: festivalClock,
      beforeValues,
      afterValues
    }], { session });

    await session.commitTransaction();
    session.endSession();

    try {
      const confirmedEntries = activeEntries.filter(e => e.status === "Confirmed");
      for (const entry of confirmedEntries) {
        for (const m of entry.members) {
          await notifyWithdrawal(
            m.user.toString(),
            event,
            cancelDoc.reason,
            entry.team ? undefined : null,
            entry._id,
            entry.team
          );
        }
      }
    } catch (notifyErr) {
      console.error("Notification failed:", notifyErr.message);
    }

    try {
      await settleGlobalWaitingList(festivalClock);
    } catch (settleErr) {
      console.error("Waiting-list settlement failed:", settleErr.message);
    }

    return res.status(200).json({
      message: "Event canceled successfully.",
      cancellation: {
        id: cancelDoc._id,
        event: event._id,
        code: event.code,
        canceledAt: cancelDoc.canceledAt,
        reason: cancelDoc.reason
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Event cancellation failed: " + error.message });
  }
};

const getCancellations = async (req, res) => {
  try {
    const cancellations = await Cancellation.find({})
      .populate("event", "code title format status organizer")
      .populate("canceledBy", "name email")
      .sort({ canceledAt: -1 });

    return res.status(200).json({ cancellations });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load cancellations: " + error.message });
  }
};

module.exports = {
  cancelEvent,
  getCancellations
};
