
const mongoose = require("mongoose");

const auditTrailSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      // Festival wide actions such as venue management are not tied to one event.
      required: false,
      index: true
    },

    actionType: {
      type: String,
      required: true,
      trim: true,
      index: true
    },

    actor: {
      type: String,
      required: true,
      trim: true
    },

    festivalTimestamp: {
      type: Date,
      required: true
    },

    beforeValues: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },

    afterValues: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    }
  },
  { timestamps: true }
);

auditTrailSchema.index({ event: 1, createdAt: -1 });
auditTrailSchema.index({ actionType: 1, createdAt: -1 });

module.exports = mongoose.model("AuditTrail", auditTrailSchema);
