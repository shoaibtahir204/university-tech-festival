
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    },

    password: {
      type: String,
      required: true,
      minlength: 8
    },

    university: {
      type: String,
      trim: true,
      required: function () {
        return this.role === "Participant";
      }
    },

    division: {
      type: String,
      enum: ["A", "B", "C"],
      required: function () {
        return this.role === "Participant";
      }
    },

    role: {
      type: String,
      enum: ["Admin", "Organizer", "Participant", "Judge"],
      default: "Participant"
    },

    scheduleRevision: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
