
const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
      index: true
    },

    entry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entry",
      required: true,
      index: true
    },

    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    reference: {
      type: String,
      required: true,
      trim: true
    },

    amount: {
      type: Number,
      required: true,
      min: 0
    },

    status: {
      type: String,
      enum: ["Pending", "Verified", "Rejected", "Voided"],
      default: "Pending",
      index: true
    },

    rejectionReason: {
      type: String,
      trim: true,
      default: null
    },

    submittedAt: {
      type: Date,
      required: true,
      default: Date.now
    },

    decidedAt: {
      type: Date,
      default: null
    },

    decidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  { timestamps: true }
);

paymentSchema.index({ reference: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });
paymentSchema.index({ invoice: 1, status: 1 });

module.exports = mongoose.model("Payment", paymentSchema);
