
const mongoose = require("mongoose");

const festivalSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },

    profileId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    firstDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },

    festivalClock: {
      type: Date,
      required: true
    },

    timeZone: {
      type: String,
      default: "Asia/Karachi"
    },

    datesLocked: {
      type: Boolean,
      default: false
    },

    // Serializes publication transactions so overlap checks cannot race.
    publicationSequence: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Festival", festivalSchema);
