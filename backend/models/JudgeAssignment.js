
const mongoose = require("mongoose");

const judgeAssignmentSchema = new mongoose.Schema(
  {
    competition: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true
    },

    judge: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SessionAllocation",
      required: true
    },

    assignedAt: {
      type: Date,
      default: Date.now
    },

    fixed: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

judgeAssignmentSchema.index({ competition: 1, judge: 1 }, { unique: true });
judgeAssignmentSchema.index({ competition: 1 });

module.exports = mongoose.model("JudgeAssignment", judgeAssignmentSchema);
