
const mongoose = require("mongoose");

const refundInstallmentSchema = new mongoose.Schema(
  {
    entry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entry",
      required: true,
      index: true
    },

    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: true
    },

    transactionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true
    },

    amount: {
      type: Number,
      required: true,
      min: 0
    },

    settledAt: {
      type: Date,
      default: Date.now
    },

    settledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("RefundInstallment", refundInstallmentSchema);
