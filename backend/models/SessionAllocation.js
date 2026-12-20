
const mongoose = require("mongoose");

const sessionAllocationSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      unique: true
    },

    venue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Venue",
      required: true,
      index: true
    },

    festivalDay: {
      type: Number,
      required: true,
      min: 1,
      max: 3,
      validate: Number.isInteger
    },

    startTime: {
      type: String,
      required: true,
      trim: true,
      match: /^([0-1]?[0-9]|2[0-3]):([0-5][0-9])$/
    },

    endTime: {
      type: String,
      required: true,
      trim: true,
      match: /^([0-1]?[0-9]|2[0-3]):([0-5][0-9])$/
    },

    version: {
      type: Number,
      default: 1,
      min: 1
    }
  },
  { timestamps: true }
);

sessionAllocationSchema.index({ venue: 1, festivalDay: 1 });

module.exports = mongoose.model("SessionAllocation", sessionAllocationSchema);
