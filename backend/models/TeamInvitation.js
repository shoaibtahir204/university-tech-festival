
const mongoose = require("mongoose");

const teamInvitationSchema = new mongoose.Schema(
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

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    status: {
      type: String,
      enum: ["Pending", "Accepted", "Declined", "Revoked", "Expired"],
      default: "Pending",
      index: true
    },

    createdAt: {
      type: Date,
      default: Date.now
    },

    respondedAt: {
      type: Date,
      default: null
    },

    revokedAt: {
      type: Date,
      default: null
    },

    expiredAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

teamInvitationSchema.index({ team: 1, recipient: 1, status: 1 });
teamInvitationSchema.index({ sender: 1, status: 1 });
teamInvitationSchema.index({ recipient: 1, status: 1 });

module.exports = mongoose.model("TeamInvitation", teamInvitationSchema);
