
const mongoose = require("mongoose");

const appealSchema = new mongoose.Schema(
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

    captain: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    criterion: {
      type: String,
      enum: ["Design", "Execution", "Impact"],
      required: true
    },

    grounds: {
      type: String,
      required: true,
      trim: true
    },

    status: {
      type: String,
      enum: ["Pending", "Accepted", "Rejected"],
      default: "Pending",
      index: true
    },

    windowStart: {
      type: Date,
      required: true
    },

    windowEnd: {
      type: Date,
      required: true
    },

    decisionBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    decisionAt: {
      type: Date,
      default: null
    },

    decisionReasons: {
      type: String,
      trim: true,
      default: null
    },

    certifiedScore: {
      type: Number,
      min: 0,
      max: 100,
      validate: Number.isInteger,
      default: null
    },

    publicationVersion: {
      type: Number,
      default: null
    }
  },
  { timestamps: true }
);

appealSchema.index({ competition: 1, team: 1, criterion: 1 }, { unique: true });

module.exports = mongoose.model("Appeal", appealSchema);
