
const Team = require("../models/Team");
const TeamInvitation = require("../models/TeamInvitation");
const Entry = require("../models/Entry");
const User = require("../models/User");
const Event = require("../models/Event");
const Festival = require("../models/Festival");
const mongoose = require("mongoose");
const {
  notifyInvitationReceived,
  notifyInvitationRevoked,
  notifyInvitationAccepted,
  notifyInvitationDeclined,
  notifyRegistrationDecision
} = require("../services/notificationService");

const MAX_TEAM_SIZE = 4;
const MIN_TEAM_SIZE = 2;

const getEventRegistrationState = (event, festivalClock) => {
  if (event.status !== "Published") return "Draft";
  if (festivalClock < event.openingAt) return "Upcoming";
  if (festivalClock < event.closingAt) return "Open";
  return "Closed";
};

// Check if user is a member (accepted or invited) of a team.
const isTeamMember = (team, userId) => {
  return team.members.some((m) => m.user.toString() === userId);
};

// Create a team for a competition.
const createTeam = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Only participants can create teams." });
    }

    const { competitionId, name } = req.body;
    if (!competitionId || !name) {
      return res.status(400).json({ message: "Competition ID and team name are required." });
    }

    let resolvedCompetitionId = competitionId;

    // Accept either a MongoDB ObjectId or an event code.
    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      const competitionByCode = await Event.findOne({ code: competitionId.toUpperCase() });
      if (!competitionByCode) {
        return res.status(404).json({ message: "Competition not found." });
      }
      resolvedCompetitionId = competitionByCode._id;
    }

    if (!mongoose.Types.ObjectId.isValid(resolvedCompetitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    const festival = await Festival.findOne();
    if (!festival) {
      return res.status(404).json({ message: "Festival not configured." });
    }

    const competition = await Event.findById(resolvedCompetitionId);
    if (!competition) {
      return res.status(404).json({ message: "Competition not found." });
    }

    if (competition.format !== "Competition") {
      return res.status(400).json({ message: "Teams can only be created for competitions." });
    }

    const state = getEventRegistrationState(competition, festival.festivalClock);
    if (state !== "Open") {
      return res.status(400).json({ message: "Team creation is only allowed while registration is open." });
    }

    // Participant may belong to only one team in the same competition.
    const existingTeam = await Team.findOne({
      competition: resolvedCompetitionId,
      "members.user": req.user.userId,
      "members.status": { $in: ["accepted", "invited"] }
    });
    if (existingTeam) {
      return res.status(409).json({
        message: "You already belong to a team in this competition."
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const team = await Team.create(
      [
        {
          name: name.trim(),
          competition: resolvedCompetitionId,
          captain: req.user.userId,
          members: [
            {
              user: req.user.userId,
              status: "accepted",
              joinedAt: new Date()
            }
          ],
          status: "Unlocked"
        }
      ],
      { session }
    );

    const teamDoc = team[0];

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      message: "Team created successfully. You are the captain.",
      team: {
        id: teamDoc._id,
        name: teamDoc.name,
        competition: teamDoc.competition,
        captain: teamDoc.captain,
        members: teamDoc.members,
        status: teamDoc.status
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Team creation failed: " + error.message });
  }
};

// Get teams belonging to the current participant.
const getMyTeams = async (req, res) => {
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Participants only." });
    }

    const teams = await Team.find({
      "members.user": req.user.userId,
      "members.status": "accepted"
    })
      .populate("competition", "code title format closingAt status organizer")
      .populate("captain", "name email")
      .populate("members.user", "name email division")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      teams: teams.map((t) => ({
        id: t._id,
        name: t.name,
        competition: t.competition,
        captain: t.captain,
        status: t.status,
        members: t.members.map((m) => ({
          user: m.user._id,
          name: m.user.name,
          email: m.user.email,
          division: m.user.division,
          status: m.status,
          role: m.user._id.toString() === t.captain.toString() ? "Captain" : "Member"
        })),
        invitationCount: t.invitations ? t.invitations.length : 0,
        createdAt: t.createdAt
      }))
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load teams: " + error.message });
  }
};

// Get a single team's details.
const getTeamById = async (req, res) => {
  try {
    const { teamId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: "Invalid team ID." });
    }

    const team = await Team.findById(teamId)
      .populate("competition", "code title format closingAt status organizer")
      .populate("captain", "name email")
      .populate("members.user", "name email division")
      .populate("invitations")
      .lean();

    if (!team) {
      return res.status(404).json({ message: "Team not found." });
    }

    const isCaptain = team.captain._id.toString() === req.user.userId;
    const isMember = team.members.some(
      (m) => m.user._id.toString() === req.user.userId
    );
    const isOrganizer =
      req.user.role === "Organizer" &&
      team.competition.organizer &&
      team.competition.organizer._id.toString() === req.user.userId;
    const isAdmin = req.user.role === "Admin";

    if (!isCaptain && !isMember && !isOrganizer && !isAdmin) {
      return res.status(403).json({ message: "You are not authorized to view this team." });
    }

    const festival = await Festival.findOne();
    const festivalClock = festival ? festival.festivalClock : null;
    const state = getEventRegistrationState(team.competition, festivalClock);

    return res.status(200).json({
      team: {
        id: team._id,
        name: team.name,
        competition: {
          code: team.competition.code,
          title: team.competition.title,
          format: team.competition.format,
          registrationState: state
        },
        captain: team.captain,
        status: team.status,
        acceptedMembers: team.members
          .filter((m) => m.status === "accepted")
          .map((m) => ({
            user: m.user._id,
            name: m.user.name,
            email: m.user.email,
            division: m.user.division,
            role: m.user._id.toString() === team.captain._id.toString() ? "Captain" : "Member"
          })),
        outstandingInvitations: (team.invitations || [])
          .filter((inv) => inv.status === "Pending")
          .map((inv) => ({
            id: inv._id,
            recipient: inv.recipient,
            status: inv.status,
            createdAt: inv.createdAt
          })),
        registrationStatus: team.entry ? "registered" : "not_registered"
      }
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load team: " + error.message });
  }
};

// Leave a team (member). Captain must transfer first.
const leaveTeam = async (req, res) => {
  let session;
  try {
    const { teamId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: "Invalid team ID." });
    }

    const userId = req.user.userId;

    const festival = await Festival.findOne();
    if (!festival) {
      return res.status(404).json({ message: "Festival not configured." });
    }

    const team = await Team.findById(teamId).populate("competition");
    if (!team) {
      return res.status(404).json({ message: "Team not found." });
    }

    const competition = team.competition;
    const state = getEventRegistrationState(competition, festival.festivalClock);
    if (state !== "Open") {
      return res.status(400).json({ message: "Membership changes are only allowed while registration is open." });
    }

    if (team.status !== "Unlocked") {
      return res.status(400).json({ message: "Team roster is locked." });
    }

    const memberIndex = team.members.findIndex(
      (m) => m.user.toString() === userId
    );
    if (memberIndex === -1) {
      return res.status(404).json({ message: "You are not a member of this team." });
    }

    const member = team.members[memberIndex];

    if (member.status !== "accepted") {
      // An invited (not yet accepted) user can just decline/ignore; remove invitation.
      // Treat as removing the pending membership.
      team.members.splice(memberIndex, 1);
      await team.save();
      return res.status(200).json({ message: "Invitation removed." });
    }

    if (team.captain.toString() === userId) {
      // Captain must transfer leadership first.
      const acceptedOthers = team.members.filter(
        (m) => m.user.toString() !== userId && m.status === "accepted"
      );
      if (acceptedOthers.length === 0) {
        return res.status(400).json({
          message: "Captain must transfer leadership to another accepted member before leaving."
        });
      }
      return res.status(400).json({
        message: "Captain must transfer leadership to another accepted member before leaving. Use transfer-captaincy."
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    team.members.splice(memberIndex, 1);
    await team.save({ session });

    // If this member had an active waiting/confirmed entry for this competition, withdraw it.
    const entry = await Entry.findOne({
      team: team._id,
      status: { $in: ["Confirmed", "Waiting"] }
    }).session(session);

    if (entry) {
      entry.status = "Withdrawn";
      entry.withdrawnAt = new Date();
      await entry.save({ session });

      await Team.findByIdAndUpdate(team._id, {
        $set: { status: "Unlocked", entry: null }
      }, { session });
    }

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({ message: "You have left the team." });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Failed to leave team: " + error.message });
  }
};

// Transfer captaincy to another accepted member.
const transferCaptaincy = async (req, res) => {
  let session;
  try {
    const { teamId } = req.params;
    const { newCaptainId } = req.body;
    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: "Invalid team ID." });
    }

    const userId = req.user.userId;
    const festival = await Festival.findOne();
    if (!festival) {
      return res.status(404).json({ message: "Festival not configured." });
    }

    const team = await Team.findById(teamId).populate("competition");
    if (!team) {
      return res.status(404).json({ message: "Team not found." });
    }

    if (team.captain.toString() !== userId) {
      return res.status(403).json({ message: "Only the captain can transfer leadership." });
    }

    if (team.status !== "Unlocked") {
      return res.status(400).json({ message: "Team roster is locked." });
    }

    const competition = team.competition;
    const state = getEventRegistrationState(competition, festival.festivalClock);
    if (state !== "Open") {
      return res.status(400).json({ message: "Captaincy transfer is only allowed while registration is open." });
    }

    if (!mongoose.Types.ObjectId.isValid(newCaptainId)) {
      return res.status(400).json({ message: "Invalid new captain ID." });
    }

    const newCaptain = team.members.find(
      (m) => m.user.toString() === newCaptainId && m.status === "accepted"
    );
    if (!newCaptain) {
      return res.status(400).json({ message: "New captain must be an accepted member of the team." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    team.captain = newCaptainId;
    await team.save({ session });

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({ message: "Captaincy transferred.", captain: newCaptainId });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Captaincy transfer failed: " + error.message });
  }
};

// Organizer: list teams for their competition.
const getCompetitionTeams = async (req, res) => {
  try {
    const { competitionId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    const competition = await Event.findById(competitionId);
    if (!competition) {
      return res.status(404).json({ message: "Competition not found." });
    }

    if (
      competition.organizer.toString() !== req.user.userId &&
      req.user.role !== "Admin"
    ) {
      return res.status(403).json({ message: "You can only view teams for your own competitions." });
    }

    const teams = await Team.find({ competition: competitionId })
      .populate("captain", "name email")
      .populate("members.user", "name email division")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      teams: teams.map((t) => ({
        id: t._id,
        name: t.name,
        captain: t.captain,
        status: t.status,
        entry: t.entry,
        acceptedMembers: t.members.filter((m) => m.status === "accepted").length,
        members: t.members.map((m) => ({
          user: m.user._id,
          name: m.user.name,
          email: m.user.email,
          division: m.user.division,
          status: m.status,
          role: m.user._id.toString() === t.captain.toString() ? "Captain" : "Member"
        }))
      }))
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load competition teams: " + error.message });
  }
};

module.exports = {
  createTeam,
  getMyTeams,
  getTeamById,
  leaveTeam,
  transferCaptaincy,
  getCompetitionTeams,
  isTeamMember,
  MIN_TEAM_SIZE,
  MAX_TEAM_SIZE
};
