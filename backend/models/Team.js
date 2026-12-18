
const mongoose = require("mongoose");

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },

    competition: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true
    },

    captain: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    members: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true
        },
        status: {
          type: String,
          enum: ["accepted", "invited"],
          default: "accepted"
        },
        joinedAt: {
          type: Date,
          default: Date.now
        },
        invitedAt: {
          type: Date,
          default: null
        }
      }
    ],

    invitations: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "TeamInvitation",
        default: []
      }
    ],

    status: {
      type: String,
      enum: ["Unlocked", "Locked"],
      default: "Unlocked",
      index: true
    },

    entry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entry",
      default: null
    },

    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

teamSchema.index({ competition: 1, captain: 1 });
teamSchema.index({ competition: 1, status: 1 });

module.exports = mongoose.model("Team", teamSchema);
