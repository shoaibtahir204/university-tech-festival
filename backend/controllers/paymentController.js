
const Payment = require("../models/Payment");
const Invoice = require("../models/Invoice");
const Entry = require("../models/Entry");
const User = require("../models/User");
const mongoose = require("mongoose");
const AuditTrail = require("../models/AuditTrail");

const submitPayment = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Only participants can submit payments." });
    }

    const { invoiceId, reference, amount } = req.body;

    if (!invoiceId || !reference || amount === undefined) {
      return res.status(400).json({ message: "Invoice ID, reference and amount are required." });
    }

    if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
      return res.status(400).json({ message: "Invalid invoice ID." });
    }

    const trimmedRef = reference.trim();
    if (!trimmedRef) {
      return res.status(400).json({ message: "Payment reference is required." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const invoice = await Invoice.findById(invoiceId).session(session);
    if (!invoice) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Invoice not found." });
    }

    invoice.financialRevision = (invoice.financialRevision || 0) + 1;
    await invoice.save({ session });

    const entry = await Entry.findById(invoice.entry).session(session);
    if (!entry) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Entry not found." });
    }

    const isMember = entry.members.some(
      m => m.user.toString() === req.user.userId
    );
    const isCaptain =
      entry.originalCaptain &&
      entry.originalCaptain.toString() === req.user.userId;

    const canPay =
      (entry.format === "Workshop" && isMember) ||
      (entry.format === "Competition" && isCaptain);

    if (!canPay) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ message: "You are not authorized to pay this invoice." });
    }

    if (invoice.status === "Voided") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "This invoice has been voided." });
    }

    if (invoice.status === "Settled") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "This invoice is already settled." });
    }

    const outstanding = invoice.outstandingBalance;
    if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Payment amount must be a positive whole number of rupees." });
    }
    if (amount !== outstanding) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        message: `Payment must equal the full outstanding balance of PKR ${outstanding}. Partial and excess payments are not allowed.`
      });
    }

    const existingPending = await Payment.findOne({
      invoice: invoice._id,
      status: "Pending"
    }).session(session);

    if (existingPending) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({
        message: "A payment is already pending for this invoice. Please wait for administrator review."
      });
    }

    const existingRef = await Payment.findOne({
      reference: { $regex: new RegExp(`^${trimmedRef.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), $options: "i" }
    }).session(session);

    if (existingRef) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({
        message: "This payment reference is already used. Please use a different reference."
      });
    }

    const payment = await Payment.create([{
      invoice: invoice._id,
      entry: entry._id,
      participant: req.user.userId,
      reference: trimmedRef,
      amount,
      status: "Pending",
      submittedAt: new Date()
    }], { session });

    const paymentDoc = payment[0];

    await AuditTrail.create([{
      event: invoice.event,
      actionType: "PaymentSubmitted",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: null,
      afterValues: {
        paymentId: paymentDoc._id,
        invoice: invoiceId,
        reference: trimmedRef,
        amount
      }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      message: "Payment submitted successfully and is pending administrator verification.",
      payment: {
        id: paymentDoc._id,
        reference: paymentDoc.reference,
        amount: paymentDoc.amount,
        status: paymentDoc.status,
        submittedAt: paymentDoc.submittedAt
      }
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
        ? "A concurrent payment submission changed this invoice. Refresh and retry."
        : "Payment submission failed: " + error.message
    });
  }
};

const verifyPayment = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can verify payments." });
    }

    const { paymentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(paymentId)) {
      return res.status(400).json({ message: "Invalid payment ID." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const payment = await Payment.findById(paymentId).session(session);
    if (!payment) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Payment not found." });
    }

    if (payment.status !== "Pending") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Only pending payments can be verified." });
    }

    const invoice = await Invoice.findById(payment.invoice).session(session);
    if (!invoice) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Invoice not found." });
    }

    if (invoice.status === "Settled") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Invoice is already settled." });
    }

    const beforeValues = {
      invoiceStatus: invoice.status,
      verifiedAmount: invoice.verifiedAmount,
      outstandingBalance: invoice.outstandingBalance,
      paymentStatus: payment.status
    };

    payment.status = "Verified";
    payment.decidedAt = new Date();
    payment.decidedBy = req.user.userId;
    await payment.save({ session });

    invoice.verifiedAmount = payment.amount;
    invoice.outstandingBalance = Math.max(0, invoice.finalCharge - payment.amount);
    invoice.status = invoice.outstandingBalance === 0 ? "Settled" : "PartiallyPaid";
    await invoice.save({ session });

    const afterValues = {
      invoiceStatus: invoice.status,
      verifiedAmount: invoice.verifiedAmount,
      outstandingBalance: invoice.outstandingBalance,
      paymentStatus: payment.status
    };

    await AuditTrail.create([{
      event: invoice.event,
      actionType: "PaymentVerified",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues,
      afterValues
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({
      message: "Payment verified successfully.",
      payment: {
        id: payment._id,
        status: payment.status,
        decidedAt: payment.decidedAt
      },
      invoice: {
        id: invoice._id,
        status: invoice.status,
        verifiedAmount: invoice.verifiedAmount,
        outstandingBalance: invoice.outstandingBalance
      }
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
        ? "A concurrent payment decision changed this invoice. Refresh and retry."
        : "Payment verification failed: " + error.message
    });
  }
};

const rejectPayment = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can reject payments." });
    }

    const { paymentId } = req.params;
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: "Rejection reason is required." });
    }

    if (!mongoose.Types.ObjectId.isValid(paymentId)) {
      return res.status(400).json({ message: "Invalid payment ID." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const payment = await Payment.findById(paymentId).session(session);
    if (!payment) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Payment not found." });
    }

    if (payment.status !== "Pending") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Only pending payments can be rejected." });
    }

    const invoice = await Invoice.findById(payment.invoice).session(session);
    if (!invoice) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Invoice not found." });
    }

    const beforeValues = {
      paymentStatus: payment.status,
      invoiceStatus: invoice.status
    };

    payment.status = "Rejected";
    payment.decidedAt = new Date();
    payment.decidedBy = req.user.userId;
    payment.rejectionReason = reason.trim();
    await payment.save({ session });

    const afterValues = {
      paymentStatus: payment.status,
      rejectionReason: payment.rejectionReason,
      invoiceStatus: invoice.status
    };

    await AuditTrail.create([{
      event: invoice.event,
      actionType: "PaymentRejected",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues,
      afterValues
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({
      message: "Payment rejected.",
      payment: {
        id: payment._id,
        status: payment.status,
        rejectionReason: payment.rejectionReason,
        decidedAt: payment.decidedAt
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Payment rejection failed: " + error.message });
  }
};

const getPaymentByReference = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can look up payments by reference." });
    }

    const { reference } = req.params;
    const trimmedRef = reference.trim();

    if (!trimmedRef) {
      return res.status(400).json({ message: "Reference is required." });
    }

    const payment = await Payment.findOne({
      reference: { $regex: new RegExp(`^${trimmedRef.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), $options: "i" }
    })
      .populate("invoice", "entryId finalCharge status")
      .populate("entry", "entryId")
      .populate("participant", "name email");

    if (!payment) {
      return res.status(404).json({ message: "Payment not found." });
    }

    return res.status(200).json({ payment });
  } catch (error) {
    return res.status(500).json({ message: "Failed to look up payment: " + error.message });
  }
};

const getMyPayments = async (req, res) => {
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Participants only." });
    }

    const payments = await Payment.find({ participant: req.user.userId })
      .populate("invoice", "entryId finalCharge status")
      .populate("entry", "entryId")
      .sort({ submittedAt: -1 });

    return res.status(200).json({ payments });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load payments: " + error.message });
  }
};

module.exports = {
  submitPayment,
  verifyPayment,
  rejectPayment,
  getPaymentByReference,
  getMyPayments
};
