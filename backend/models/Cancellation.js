
const mongoose = require("mongoose");

const cancellationSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      unique: true,
      index: true
    },

    canceledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    canceledAt: {
      type: Date,
      default: Date.now
    },

    reason: {
      type: String,
      trim: true,
      default: null
    },

    publicRecord: {
      type: String,
      trim: true,
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Cancellation", cancellationSchema);
