
const mongoose = require("mongoose");

const venueSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z0-9]+$/
    },

    name: {
      type: String,
      required: true,
      trim: true
    },

    seats: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger
    },

    scheduleRevision: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  { timestamps: true }
);

venueSchema.index({ code: 1 }, { unique: true });

module.exports = mongoose.model("Venue", venueSchema);
