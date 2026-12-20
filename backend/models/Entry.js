
const mongoose = require("mongoose");

const entrySchema = new mongoose.Schema(
  {
    entryId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true
    },

    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    format: {
      type: String,
      enum: ["Workshop", "Competition"],
      required: true
    },

    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null
    },

    status: {
      type: String,
      enum: ["Confirmed", "Waiting", "Withdrawn", "Expired"],
      required: true,
      index: true
    },

    division: {
      type: String,
      enum: ["A", "B", "C"],
      required: true
    },

    submittedAt: {
      type: Date,
      required: true
    },

    confirmedAt: {
      type: Date,
      default: null
    },

    allowanceConsumed: {
      type: Number,
      default: 0,
      min: 0
    },

    members: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true
        },
        role: {
          type: String,
          enum: ["Captain", "Member"],
          required: true
        }
      }
    ],

    originalRoster: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true
        },
        role: {
          type: String,
          enum: ["Captain", "Member"],
          required: true
        },
        joinedAt: {
          type: Date,
          default: Date.now
        }
      }
    ],

    originalCaptain: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },

    withdrawalReason: {
      type: String,
      trim: true,
      default: null
    },

    withdrawalType: {
      type: String,
      enum: ["Voluntary", "Organizer", "Cancellation"],
      default: null
    },

    withdrawnAt: {
      type: Date,
      default: null
    },

    blockingMembers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    ]
  },
  { timestamps: true }
);

entrySchema.index({ event: 1, status: 1 });
entrySchema.index({ participant: 1, status: 1 });
entrySchema.index({ event: 1, participant: 1, status: 1 });
entrySchema.index({ team: 1 });

module.exports = mongoose.model("Entry", entrySchema);
