
const TeamInvitation = require("../models/TeamInvitation");
const Team = require("../models/Team");
const User = require("../models/User");
const Event = require("../models/Event");
const Festival = require("../models/Festival");
const mongoose = require("mongoose");
const {
  notifyInvitationReceived,
  notifyInvitationRevoked,
  notifyInvitationAccepted,
  notifyInvitationDeclined
} = require("../services/notificationService");

const getEventRegistrationState = (event, festivalClock) => {
  if (event.status !== "Published") return "Draft";
  if (festivalClock < event.openingAt) return "Upcoming";
  if (festivalClock < event.closingAt) return "Open";
  return "Closed";
};

// Send an invitation (captain only).
const sendInvitation = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Only participants can send invitations." });
    }

    const { teamId, recipientEmail } = req.body;
    if (!teamId || !recipientEmail) {
      return res.status(400).json({ message: "Team ID and recipient email are required." });
    }

    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: "Invalid team ID." });
    }

    const team = await Team.findById(teamId).populate("competition");
    if (!team) {
      return res.status(404).json({ message: "Team not found." });
    }

    if (team.captain.toString() !== req.user.userId) {
      return res.status(403).json({ message: "Only the captain can send invitations." });
    }

    if (team.status !== "Unlocked") {
      return res.status(400).json({ message: "Team roster is locked." });
    }

    const competition = team.competition;
    const festival = await Festival.findOne();
    const state = getEventRegistrationState(competition, festival.festivalClock);
    if (state !== "Open") {
      return res.status(400).json({ message: "Invitations can only be sent while registration is open." });
    }

    const recipient = await User.findOne({ email: recipientEmail.trim().toLowerCase(), role: "Participant" });
    if (!recipient) {
      return res.status(404).json({ message: "Recipient is not a registered participant." });
    }

    if (recipient._id.toString() === req.user.userId) {
      return res.status(400).json({ message: "You cannot invite yourself." });
    }

    // Recipient must not already belong to a team in this competition.
    const existingTeam = await Team.findOne({
      competition: competition._id,
      "members.user": recipient._id,
      "members.status": { $in: ["accepted", "invited"] }
    });
    if (existingTeam) {
      return res.status(409).json({ message: "Recipient already belongs to a team in this competition." });
    }

    // No two outstanding invitations for the same person.
    const outstanding = await TeamInvitation.findOne({
      team: team._id,
      recipient: recipient._id,
      status: "Pending"
    });
    if (outstanding) {
      return res.status(409).json({ message: "An outstanding invitation already exists for this person." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const invitation = await TeamInvitation.create(
      [
        {
          competition: competition._id,
          team: team._id,
          sender: req.user.userId,
          recipient: recipient._id,
          status: "Pending",
          createdAt: new Date()
        }
      ],
      { session }
    );

    const invDoc = invitation[0];

    team.invitations.push(invDoc._id);
    await team.save({ session });

    await session.commitTransaction();
    session.endSession();

    await notifyInvitationReceived(
      recipient._id.toString(), competition, team.name,
      req.user.name || req.user.email, team._id
    );

    return res.status(201).json({
      message: "Invitation sent.",
      invitation: {
        id: invDoc._id,
        team: team.name,
        competition: competition.code,
        recipient: recipient.email,
        status: invDoc.status,
        createdAt: invDoc.createdAt
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Invitation failed: " + error.message });
  }
};

// View invitations sent by the current user (captain).
const getSentInvitations = async (req, res) => {
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Participants only." });
    }

    const invitations = await TeamInvitation.find({ sender: req.user.userId })
      .populate("team", "name")
      .populate("recipient", "name email")
      .populate("competition", "code title")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      invitations: invitations.map((inv) => ({
        id: inv._id,
        team: inv.team ? inv.team.name : null,
        competition: inv.competition ? inv.competition.code : null,
        recipient: inv.recipient,
        status: inv.status,
        createdAt: inv.createdAt,
        respondedAt: inv.respondedAt,
        revokedAt: inv.revokedAt,
        expiredAt: inv.expiredAt
      }))
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load sent invitations: " + error.message });
  }
};

// View invitations received by the current user.
const getReceivedInvitations = async (req, res) => {
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Participants only." });
    }

    const invitations = await TeamInvitation.find({ recipient: req.user.userId })
      .populate("team", "name")
      .populate("sender", "name email")
      .populate("competition", "code title")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      invitations: invitations.map((inv) => ({
        id: inv._id,
        team: inv.team ? inv.team.name : null,
        competition: inv.competition ? inv.competition.code : null,
        sender: inv.sender,
        status: inv.status,
        createdAt: inv.createdAt,
        respondedAt: inv.respondedAt,
        revokedAt: inv.revokedAt,
        expiredAt: inv.expiredAt
      }))
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load received invitations: " + error.message });
  }
};

// Accept an invitation (recipient only).
const acceptInvitation = async (req, res) => {
  let session;
  try {
    const { invitationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(invitationId)) {
      return res.status(400).json({ message: "Invalid invitation ID." });
    }

    const userId = req.user.userId;
    const festival = await Festival.findOne();
    if (!festival) {
      return res.status(404).json({ message: "Festival not configured." });
    }

    const invitation = await TeamInvitation.findById(invitationId)
      .populate("team")
      .populate("competition");
    if (!invitation) {
      return res.status(404).json({ message: "Invitation not found." });
    }

    if (invitation.recipient.toString() !== userId) {
      return res.status(403).json({ message: "Only the recipient can accept this invitation." });
    }

    if (invitation.status !== "Pending") {
      return res.status(400).json({ message: "This invitation is no longer pending." });
    }

    const team = invitation.team;
    const competition = invitation.competition;
    const state = getEventRegistrationState(competition, festival.festivalClock);
    if (state !== "Open") {
      return res.status(400).json({ message: "Invitations can only be accepted while registration is open." });
    }

    if (team.status !== "Unlocked") {
      return res.status(400).json({ message: "Team roster is locked." });
    }

    // Recipient must not already belong to a team in this competition.
    const existingTeam = await Team.findOne({
      competition: competition._id,
      "members.user": userId,
      "members.status": { $in: ["accepted", "invited"] }
    });
    if (existingTeam) {
      return res.status(409).json({ message: "You already belong to a team in this competition." });
    }

    // Team size limit.
    const acceptedCount = team.members.filter((m) => m.status === "accepted").length;
    if (acceptedCount >= 4) {
      return res.status(400).json({ message: "Team already has the maximum of 4 accepted members." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    // Accept invitation.
    invitation.status = "Accepted";
    invitation.respondedAt = new Date();
    await invitation.save({ session });

    // Update team member from invited to accepted.
    const memberIdx = team.members.findIndex(
      (m) => m.user.toString() === userId.toString()
    );
    if (memberIdx !== -1) {
      team.members[memberIdx].status = "accepted";
      team.members[memberIdx].joinedAt = new Date();
    } else {
      team.members.push({ user: userId, status: "accepted", joinedAt: new Date() });
    }
    await team.save({ session });

    // Expire recipient's other pending invitations for this competition.
    await TeamInvitation.updateMany(
      {
        recipient: userId,
        competition: competition._id,
        status: "Pending",
        _id: { $ne: invitation._id }
      },
      { $set: { status: "Expired", expiredAt: new Date(), respondedAt: new Date() } },
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    await notifyInvitationAccepted(
      invitation.sender.toString(),
      competition,
      team.name,
      req.user.name || req.user.email,
      team._id
    );

    return res.status(200).json({
      message: "Invitation accepted. You have joined the team.",
      team: {
        id: team._id,
        name: team.name,
        captain: team.captain
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Acceptance failed: " + error.message });
  }
};

// Decline an invitation (recipient only).
const declineInvitation = async (req, res) => {
  let session;
  try {
    const { invitationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(invitationId)) {
      return res.status(400).json({ message: "Invalid invitation ID." });
    }

    const userId = req.user.userId;

    const invitation = await TeamInvitation.findById(invitationId)
      .populate("team")
      .populate("competition")
      .populate("sender", "name email");
    if (!invitation) {
      return res.status(404).json({ message: "Invitation not found." });
    }

    if (invitation.recipient.toString() !== userId) {
      return res.status(403).json({ message: "Only the recipient can decline this invitation." });
    }

    if (invitation.status !== "Pending") {
      return res.status(400).json({ message: "This invitation is no longer pending." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    invitation.status = "Declined";
    invitation.respondedAt = new Date();
    await invitation.save({ session });

    // Remove the invited membership entry.
    const team = await Team.findById(invitation.team._id).session(session);
    team.members = team.members.filter(
      (m) => m.user.toString() !== userId.toString()
    );
    await team.save({ session });

    await session.commitTransaction();
    session.endSession();

    await notifyInvitationDeclined(
      invitation.sender._id.toString(),
      invitation.competition,
      invitation.team.name,
      req.user.name || req.user.email,
      invitation.team._id
    );

    return res.status(200).json({ message: "Invitation declined." });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Decline failed: " + error.message });
  }
};

// Revoke an outstanding invitation (captain only).
const revokeInvitation = async (req, res) => {
  let session;
  try {
    const { invitationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(invitationId)) {
      return res.status(400).json({ message: "Invalid invitation ID." });
    }

    const userId = req.user.userId;

    const invitation = await TeamInvitation.findById(invitationId)
      .populate("team")
      .populate("recipient", "name email")
      .populate("competition", "code title");
    if (!invitation) {
      return res.status(404).json({ message: "Invitation not found." });
    }

    if (invitation.sender.toString() !== userId) {
      return res.status(403).json({ message: "Only the captain can revoke this invitation." });
    }

    if (invitation.status !== "Pending") {
      return res.status(400).json({ message: "This invitation is no longer outstanding." });
    }

    const team = await Team.findById(invitation.team._id);
    if (team.captain.toString() !== userId) {
      return res.status(403).json({ message: "Only the captain can revoke invitations." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    invitation.status = "Revoked";
    invitation.revokedAt = new Date();
    invitation.respondedAt = new Date();
    await invitation.save({ session });

    // Remove the invited membership entry.
    const t = await Team.findById(invitation.team._id).session(session);
    t.members = t.members.filter(
      (m) => m.user.toString() !== invitation.recipient.toString()
    );
    await t.save({ session });

    await session.commitTransaction();
    session.endSession();

    await notifyInvitationRevoked(
      invitation.recipient._id.toString(),
      invitation.competition,
      invitation.team.name,
      req.user.name || req.user.email,
      invitation.team._id
    );

    return res.status(200).json({ message: "Invitation revoked." });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Revocation failed: " + error.message });
  }
};

// View invitation history (sent + received).
const getInvitationHistory = async (req, res) => {
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Participants only." });
    }

    const invitations = await TeamInvitation.find({
      $or: [{ sender: req.user.userId }, { recipient: req.user.userId }]
    })
      .populate("team", "name")
      .populate("sender", "name email")
      .populate("recipient", "name email")
      .populate("competition", "code title")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      invitations: invitations.map((inv) => ({
        id: inv._id,
        team: inv.team ? inv.team.name : null,
        competition: inv.competition ? inv.competition.code : null,
        sender: inv.sender,
        recipient: inv.recipient,
        status: inv.status,
        createdAt: inv.createdAt,
        respondedAt: inv.respondedAt,
        revokedAt: inv.revokedAt,
        expiredAt: inv.expiredAt
      }))
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load invitation history: " + error.message });
  }
};

module.exports = {
  sendInvitation,
  getSentInvitations,
  getReceivedInvitations,
  acceptInvitation,
  declineInvitation,
  revokeInvitation,
  getInvitationHistory
};
