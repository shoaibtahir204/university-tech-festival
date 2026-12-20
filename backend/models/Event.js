
const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z0-9]+$/
    },

    title: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      required: true,
      trim: true
    },

    format: {
      type: String,
      enum: ["Workshop", "Competition"],
      required: true
    },

    capacity: {
      type: Number,
      required: true,
      min: 1,
      max: 28,
      validate: Number.isInteger
    },

    fee: {
      type: Number,
      required: true,
      min: 0,
      max: 7000,
      validate: Number.isInteger
    },

    openingAt: {
      type: Date,
      required: true
    },

    closingAt: {
      type: Date,
      required: true
    },

    status: {
      type: String,
      enum: ["Draft", "Published", "Canceled"],
      default: "Draft"
    },

    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  { timestamps: true }
);

eventSchema.pre("validate", function () {
  if (
    this.openingAt &&
    this.closingAt &&
    this.openingAt >= this.closingAt
  ) {
    this.invalidate(
      "closingAt",
      "Closing time must be after opening time."
    );
  }
});

eventSchema.methods.getRegistrationState = function (festivalClock) {
  if (this.status !== "Published") {
    return "Draft";
  }

  if (festivalClock < this.openingAt) {
    return "Upcoming";
  }

  if (festivalClock < this.closingAt) {
    return "Open";
  }

  return "Closed";
};

module.exports = mongoose.model("Event", eventSchema);
