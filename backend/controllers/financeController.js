
const RefundInstallment = require("../models/RefundInstallment");
const Invoice = require("../models/Invoice");
const Entry = require("../models/Entry");
const Payment = require("../models/Payment");
const AuditTrail = require("../models/AuditTrail");
const Event = require("../models/Event");
const User = require("../models/User");
const mongoose = require("mongoose");

const settleRefundInstallment = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can settle refund installments." });
    }

    const { entryId, transactionId, amount } = req.body;

    if (!entryId || !transactionId || amount === undefined) {
      return res.status(400).json({ message: "Entry ID, transaction ID and amount are required." });
    }

    if (!mongoose.Types.ObjectId.isValid(entryId)) {
      return res.status(400).json({ message: "Invalid entry ID." });
    }

    if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0) {
      return res.status(400).json({ message: "Amount must be a positive whole number of rupees." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const existingInstallment = await RefundInstallment.findOne({ transactionId }).session(session);
    if (existingInstallment) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({ message: "Transaction ID already used for another operation." });
    }

    const entry = await Entry.findById(entryId).session(session);
    if (!entry) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Entry not found." });
    }

    const invoice = await Invoice.findOne({ entry: entry._id }).session(session);
    if (!invoice) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Invoice not found for this entry." });
    }

    // The invoice write makes concurrent installment requests contend on one
    // document, preventing two snapshots from over-refunding the same entry.
    invoice.financialRevision = (invoice.financialRevision || 0) + 1;
    await invoice.save({ session });

    const totalRefunded = await RefundInstallment.aggregate([
      { $match: { entry: entry._id } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]).session(session ? session : null);

    const alreadyRefunded = totalRefunded.length > 0 ? totalRefunded[0].total : 0;

    const refundEntitlement = invoice.refundEntitlement || 0;
    const remainingRefund = refundEntitlement - alreadyRefunded;

    if (amount > remainingRefund) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        message: `Installment amount exceeds unpaid refund entitlement. Remaining: PKR ${remainingRefund}.`
      });
    }

    const installment = await RefundInstallment.create([{
      entry: entry._id,
      invoice: invoice._id,
      transactionId: transactionId.trim(),
      amount,
      settledAt: new Date(),
      settledBy: req.user.userId
    }], { session });

    const installDoc = installment[0];

    await AuditTrail.create([{
      event: invoice.event,
      actionType: "RefundInstallment",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: { alreadyRefunded, remainingRefund },
      afterValues: { transactionId: installDoc.transactionId, amount: installDoc.amount }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      message: "Refund installment settled successfully.",
      installment: {
        id: installDoc._id,
        transactionId: installDoc.transactionId,
        amount: installDoc.amount,
        settledAt: installDoc.settledAt
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: "Transaction ID already used." });
    }
    const concurrentWrite = error.code === 112 || error.code === 251 ||
      (typeof error.hasErrorLabel === "function" && error.hasErrorLabel("TransientTransactionError"));
    return res.status(concurrentWrite ? 409 : 500).json({
      message: concurrentWrite
        ? "A concurrent refund changed the remaining entitlement. Refresh and retry."
        : "Refund installment failed: " + error.message
    });
  }
};

const getFinancialReport = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can view financial reports." });
    }

    const { organizerId, eventId } = req.query;

    const matchStage = {};
    if (organizerId) matchStage.organizer = organizerId;
    if (eventId) matchStage._id = eventId;

    const events = await Event.find(matchStage).select("_id code title organizer");

    const eventIds = events.map(e => e._id);
    const eventMap = {};
    events.forEach(e => { eventMap[e._id.toString()] = { code: e.code, title: e.title, organizer: e.organizer }; });

    const entries = await Entry.find({ event: { $in: eventIds } });

    const entryIds = entries.map(e => e._id);

    const invoices = await Invoice.find({ entry: { $in: entryIds } });

    const invoiceIds = invoices.map(i => i._id);

    const verifiedPayments = await Payment.aggregate([
      { $match: { invoice: { $in: invoiceIds }, status: "Verified" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
    ]);

    const refundsPaid = await RefundInstallment.aggregate([
      { $match: { entry: { $in: entryIds } } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
    ]);

    const verifiedTotal = verifiedPayments.length > 0 ? verifiedPayments[0].total : 0;
    const refundsTotal = refundsPaid.length > 0 ? refundsPaid[0].total : 0;
    const refundEntitlementTotal = invoices.reduce(
      (sum, invoice) => sum + (invoice.refundEntitlement || 0),
      0
    );

    const entryCounts = {};
    for (const e of entries) {
      entryCounts[e.status] = (entryCounts[e.status] || 0) + 1;
    }

    const report = {
      events: events.map(e => ({
        id: e._id,
        code: e.code,
        title: e.title,
        organizer: e.organizer
      })),
      entryCounts,
      verifiedReceipts: verifiedTotal,
      refundsPaid: refundsTotal,
      refundsOutstanding: Math.max(0, refundEntitlementTotal - refundsTotal),
      netCashRetained: verifiedTotal - refundsTotal
    };

    return res.status(200).json(report);
  } catch (error) {
    return res.status(500).json({ message: "Failed to generate financial report: " + error.message });
  }
};

const getAuditTrail = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can view audit trail." });
    }

    const { eventId, actionType, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (eventId) filter.event = eventId;
    if (actionType) filter.actionType = actionType;

    const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.max(1, parseInt(limit, 10));

    const [auditRecords, total] = await Promise.all([
      AuditTrail.find(filter)
        .populate("event", "code title")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Math.max(1, parseInt(limit, 10))),
      AuditTrail.countDocuments(filter)
    ]);

    return res.status(200).json({
      auditRecords,
      total,
      currentPage: Math.max(1, parseInt(page, 10)),
      totalPages: Math.ceil(total / Math.max(1, parseInt(limit, 10)))
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load audit trail: " + error.message });
  }
};

module.exports = {
  settleRefundInstallment,
  getFinancialReport,
  getAuditTrail
};
