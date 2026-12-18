
const express = require("express");
const router = express.Router();

const {
  sendInvitation,
  getSentInvitations,
  getReceivedInvitations,
  acceptInvitation,
  declineInvitation,
  revokeInvitation,
  getInvitationHistory
} = require("../controllers/invitationController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Participant (captain): send invitation
router.post(
  "/send",
  protect,
  authorize("Participant"),
  sendInvitation
);

// Participant: sent invitations
router.get(
  "/sent",
  protect,
  authorize("Participant"),
  getSentInvitations
);

// Participant: received invitations
router.get(
  "/received",
  protect,
  authorize("Participant"),
  getReceivedInvitations
);

// Participant (recipient): accept invitation
router.post(
  "/:invitationId/accept",
  protect,
  authorize("Participant"),
  acceptInvitation
);

// Participant (recipient): decline invitation
router.post(
  "/:invitationId/decline",
  protect,
  authorize("Participant"),
  declineInvitation
);

// Participant (captain): revoke invitation
router.post(
  "/:invitationId/revoke",
  protect,
  authorize("Participant"),
  revokeInvitation
);

// Participant: invitation history
router.get(
  "/history",
  protect,
  authorize("Participant"),
  getInvitationHistory
);

module.exports = router;
