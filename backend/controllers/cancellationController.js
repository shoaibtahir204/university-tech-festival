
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
    if (attendance) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Cannot cancel an event after attendance has opened." });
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

    const allEntries = await Entry.find({ event: event._id }).session(session);
    const activeEntries = allEntries.filter((entry) =>
      ["Confirmed", "Waiting"].includes(entry.status)
    );
    const affectedRecipients = new Map();

    for (const entry of allEntries) {
      const wasActive = ["Confirmed", "Waiting"].includes(entry.status);
      const invoice = await Invoice.findOne({ entry: entry._id }).session(session);
      let refundChanged = false;
      if (invoice) {
        const previousEntitlement = invoice.refundEntitlement || 0;
        const nextEntitlement = invoice.verifiedAmount || 0;
        const previousOutstanding = invoice.outstandingBalance;
        refundChanged = previousEntitlement !== nextEntitlement;
        invoice.refundEntitlement = nextEntitlement;
        invoice.outstandingBalance = 0;
        invoice.status = "Voided";
        invoice.financialRevision = (invoice.financialRevision || 0) + 1;
        await invoice.save({ session });

        await Payment.updateMany(
          { invoice: invoice._id, status: "Pending" },
          { $set: { status: "Voided", decidedAt: new Date(), decidedBy: req.user.userId } },
          { session }
        );

        if (wasActive || refundChanged) {
          await AuditTrail.create([{
            event: event._id,
            actionType: "CancellationRefundEntitlement",
            actor: req.user.userId,
            festivalTimestamp: festivalClock,
            beforeValues: {
              refundEntitlement: previousEntitlement,
              outstandingBalance: previousOutstanding
            },
            afterValues: {
              refundEntitlement: nextEntitlement,
              outstandingBalance: 0,
              invoiceStatus: "Voided"
            }
          }], { session });
        }
      }

      if (wasActive) {
        entry.status = "Withdrawn";
        entry.withdrawnAt = new Date();
        entry.withdrawalType = "Cancellation";
        entry.withdrawalReason = reason || "Event canceled by administrator.";
        entry.blockingMembers = [];
        await entry.save({ session });
        if (entry.format === "Competition" && entry.team) {
          await Team.findByIdAndUpdate(entry.team, {
            $set: { status: "Unlocked", entry: null }
          }, { session });
        }
      }

      if (wasActive || refundChanged) {
        for (const member of entry.members) {
          const memberId = member.user.toString();
          affectedRecipients.set(`${entry._id}:${memberId}`, {
            memberId,
            entryId: entry._id,
            teamId: entry.team || null
          });
        }
      }
    }

    event.status = "Canceled";
    await event.save({ session });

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
      for (const recipient of affectedRecipients.values()) {
        await notifyWithdrawal(
          recipient.memberId,
          event,
          cancelDoc.reason || "Event canceled by administrator.",
          recipient.teamId ? undefined : null,
          recipient.entryId,
          recipient.teamId
        );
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

const getPublicCancellations = async (_req, res) => {
  try {
    const cancellations = await Cancellation.find({})
      .populate("event", "code title")
      .select("event publicRecord canceledAt reason")
      .sort({ canceledAt: -1 });
    return res.status(200).json({ cancellations });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load public cancellations." });
  }
};

module.exports = {
  cancelEvent,
  getCancellations,
  getPublicCancellations
};
