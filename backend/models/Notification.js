
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true
    },

    entry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Entry",
      default: null
    },

    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null
    },

    action: {
      type: String,
      enum: [
        "Registration",
        "Confirmation",
        "WaitingList",
        "Promotion",
        "Withdrawal",
        "InvitationReceived",
        "InvitationRevoked",
        "InvitationAccepted",
        "InvitationDeclined",
        "Expiration"
      ],
      required: true
    },

    message: {
      type: String,
      required: true,
      trim: true
    },

    read: {
      type: Boolean,
      default: false,
      index: true
    },

    createdAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  { timestamps: false }
);

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
