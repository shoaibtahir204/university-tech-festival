
const mongoose = require("mongoose");

const invoiceSchema = new mongoose.Schema(
  {
    entry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entry",
      required: true,
      unique: true
    },

    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true
    },

    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    originalFee: {
      type: Number,
      required: true,
      min: 0
    },

    discountPercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      default: 0
    },

    discountAmount: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },

    finalCharge: {
      type: Number,
      required: true,
      min: 0
    },

    confirmedAt: {
      type: Date,
      required: true
    },

    registrationWindowStart: {
      type: Date,
      required: true
    },

    registrationWindowEnd: {
      type: Date,
      required: true
    },

    verifiedAmount: {
      type: Number,
      default: 0,
      min: 0
    },

    refundEntitlement: {
      type: Number,
      default: 0,
      min: 0
    },

    financialRevision: {
      type: Number,
      default: 0,
      min: 0
    },

    outstandingBalance: {
      type: Number,
      required: true,
      min: 0
    },

    status: {
      type: String,
      enum: ["Unpaid", "PartiallyPaid", "Settled", "Voided"],
      default: "Unpaid",
      index: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Invoice", invoiceSchema);
