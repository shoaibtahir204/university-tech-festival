
const Invoice = require("../models/Invoice");
const Entry = require("../models/Entry");
const Event = require("../models/Event");
const User = require("../models/User");
const Payment = require("../models/Payment");
const RefundInstallment = require("../models/RefundInstallment");
const mongoose = require("mongoose");
const AuditTrail = require("../models/AuditTrail");

const roundHalfUp = (value) => {
  return Math.round(value + 1e-9);
};

const generateInvoice = async (entry, session = null) => {
  const opts = session ? { session } : {};

  const existingInvoice = await Invoice.findOne({ entry: entry._id }).session(session ? session : null);
  if (existingInvoice) return existingInvoice;

  const event = await Event.findById(entry.event).session(session ? session : null);
  if (!event) throw new Error("Event not found for invoice generation.");

  const participant = await User.findById(entry.participant).session(session ? session : null);
  if (!participant) throw new Error("Participant not found for invoice generation.");

  const windowStart = event.openingAt;
  const windowEnd = event.closingAt;
  const confirmedAt = entry.confirmedAt || new Date();

  const midpoint = new Date((windowStart.getTime() + windowEnd.getTime()) / 2);

  const originalFee = event.fee || 0;
  let discountPercentage = 0;
  let discountAmount = 0;

  if (confirmedAt < midpoint) {
    discountPercentage = 10;
    discountAmount = roundHalfUp(originalFee * 0.10);
  }

  let finalCharge = originalFee - discountAmount;
  if (finalCharge < 0) finalCharge = 0;
  finalCharge = roundHalfUp(finalCharge);

  const invoice = await Invoice.create([{
    entry: entry._id,
    event: event._id,
    participant: entry.participant,
    originalFee,
    discountPercentage,
    discountAmount,
    finalCharge,
    confirmedAt,
    registrationWindowStart: windowStart,
    registrationWindowEnd: windowEnd,
    verifiedAmount: 0,
    outstandingBalance: finalCharge,
    status: finalCharge === 0 ? "Settled" : "Unpaid"
  }], { session });

  const invoiceDoc = invoice[0];

  await AuditTrail.create([{
    event: event._id,
    actionType: "InvoiceGenerated",
    actor: "System",
    festivalTimestamp: new Date(),
    beforeValues: null,
    afterValues: {
      invoiceId: invoiceDoc._id,
      entry: entry.entryId,
      originalFee,
      discountPercentage,
      discountAmount,
      finalCharge,
      confirmedAt
    }
  }], { session });

  return invoiceDoc;
};

const getInvoiceByEntry = async (req, res) => {
  try {
    const { entryId } = req.params;

    if (typeof entryId !== "string" || !entryId.trim()) {
      return res.status(400).json({ message: "Invalid entry ID." });
    }

    const entry = await Entry.findOne({ entryId: entryId.trim() }).populate("event", "organizer");
    if (!entry) {
      return res.status(404).json({ message: "Entry not found." });
    }

    const isParticipant = req.user.role === "Participant" &&
      (entry.participant.toString() === req.user.userId ||
        entry.members.some(m => m.user.toString() === req.user.userId));
    const isOrganizer = req.user.role === "Organizer" &&
      entry.event && entry.event.organizer &&
      entry.event.organizer.toString() === req.user.userId;
    const isAdmin = req.user.role === "Admin";

    if (!isParticipant && !isOrganizer && !isAdmin) {
      return res.status(403).json({ message: "You are not authorized to view this invoice." });
    }

    const invoice = await Invoice.findOne({ entry: entry._id })
      .populate("event", "code title format")
      .populate("participant", "name email");

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found for this entry." });
    }

    const payments = await Payment.find({ invoice: invoice._id }).sort({ submittedAt: 1 });
    const refunds = await RefundInstallment.find({ entry: entry._id }).sort({ settledAt: 1 });
    const refundsPaid = refunds.reduce((sum, installment) => sum + installment.amount, 0);

    return res.status(200).json({
      invoice: {
        id: invoice._id,
        entryId: entry.entryId,
        event: invoice.event,
        participant: invoice.participant,
        originalFee: invoice.originalFee,
        discountPercentage: invoice.discountPercentage,
        discountAmount: invoice.discountAmount,
        finalCharge: invoice.finalCharge,
        confirmedAt: invoice.confirmedAt,
        registrationWindowStart: invoice.registrationWindowStart,
        registrationWindowEnd: invoice.registrationWindowEnd,
        verifiedAmount: invoice.verifiedAmount,
        outstandingBalance: invoice.outstandingBalance,
        refundEntitlement: invoice.refundEntitlement || 0,
        refundsPaid,
        refundStillDue: Math.max(0, (invoice.refundEntitlement || 0) - refundsPaid),
        refunds: refunds.map((installment) => ({
          transactionId: installment.transactionId,
          amount: installment.amount,
          settledAt: installment.settledAt
        })),
        status: invoice.status,
        createdAt: invoice.createdAt
      },
      payments: payments.map(p => ({
        id: p._id,
        reference: p.reference,
        amount: p.amount,
        status: p.status,
        rejectionReason: p.rejectionReason,
        submittedAt: p.submittedAt,
        decidedAt: p.decidedAt
      }))
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load invoice: " + error.message });
  }
};

const getInvoiceById = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can view invoices by ID." });
    }

    const invoice = await Invoice.findById(req.params.id)
      .populate("entry", "entryId")
      .populate("event", "code title format")
      .populate("participant", "name email");

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found." });
    }

    return res.status(200).json({ invoice });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load invoice: " + error.message });
  }
};

const listInvoices = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can list invoices." });
    }

    const { eventId, participantId, status } = req.query;
    const filter = {};
    if (eventId) filter.event = eventId;
    if (participantId) filter.participant = participantId;
    if (status) filter.status = status;

    const invoices = await Invoice.find(filter)
      .populate("entry", "entryId")
      .populate("event", "code title format")
      .populate("participant", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({ invoices });
  } catch (error) {
    return res.status(500).json({ message: "Failed to list invoices: " + error.message });
  }
};

module.exports = {
  generateInvoice,
  getInvoiceByEntry,
  getInvoiceById,
  listInvoices
};
