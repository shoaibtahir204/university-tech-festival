
const mongoose = require("mongoose");

const evaluationSchema = new mongoose.Schema(
  {
    competition: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true
    },

    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
      index: true
    },

    judge: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    design: {
      type: Number,
      min: 0,
      max: 100,
      validate: Number.isInteger
    },

    execution: {
      type: Number,
      min: 0,
      max: 100,
      validate: Number.isInteger
    },

    impact: {
      type: Number,
      min: 0,
      max: 100,
      validate: Number.isInteger
    },

    version: {
      type: Number,
      default: 1,
      min: 1
    },

    isDraft: {
      type: Boolean,
      default: true,
      index: true
    },

    submittedAt: {
      type: Date,
      default: null
    },

    lastDraftAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

evaluationSchema.index({ competition: 1, team: 1, judge: 1 });
evaluationSchema.index({ judge: 1, isDraft: 1 });

module.exports = mongoose.model("Evaluation", evaluationSchema);
