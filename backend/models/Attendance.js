
const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      unique: true
    },

    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SessionAllocation",
      required: true,
      index: true
    },

    venue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Venue",
      required: true
    },

    festivalDay: {
      type: Number,
      required: true
    },

    startTime: {
      type: String,
      required: true
    },

    endTime: {
      type: String,
      required: true
    },

    roster: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true
        },
        decision: {
          type: String,
          enum: ["Present", "Absent"],
          default: null
        },
        decidedAt: {
          type: Date,
          default: null
        },
        decidedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          default: null
        }
      }
    ],

    openedAt: {
      type: Date,
      default: null
    },

    openedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    finalizedAt: {
      type: Date,
      default: null
    },

    finalizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    status: {
      type: String,
      enum: ["Open", "Finalized"],
      default: "Open",
      index: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Attendance", attendanceSchema);
