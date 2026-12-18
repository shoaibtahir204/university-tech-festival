
const Notification = require("../models/Notification");
const User = require("../models/User");
const Event = require("../models/Event");

const DIVISION_LABELS = { A: "Division A", B: "Division B", C: "Division C" };

const createNotification = async ({
  recipientId,
  eventId,
  action,
  message,
  entryId = null,
  teamId = null
}) => {
  const recipient = await User.findById(recipientId).select("_id");
  if (!recipient) return null;

  const event = await Event.findById(eventId).select("_id code title");
  if (!event) return null;

  const notification = await Notification.create({
    recipient: recipientId,
    event: eventId,
    entry: entryId || null,
    team: teamId || null,
    action,
    message
  });

  return notification;
};

const notifyRegistrationDecision = async (
  recipientId,
  event,
  status,
  teamName = null,
  entryId = null,
  teamId = null
) => {
  const action = status === "Waiting" ? "WaitingList" : "Registration";
  const teamPart = teamName ? ` for team "${teamName}"` : "";
  const message =
    status === "Waiting"
      ? `You have been placed on the waiting list for "${event.title}"${teamPart}.`
      : `Your registration for "${event.title}"${teamPart} has been confirmed.`;

  return createNotification({
    recipientId,
    eventId: event._id,
    action,
    message,
    entryId,
    teamId
  });
};

const notifyPromotion = async (recipientId, event, teamName = null, entryId = null, teamId = null) => {
  const teamPart = teamName ? ` for team "${teamName}"` : "";
  const message = `You have been promoted from the waiting list to confirmed registration for "${event.title}"${teamPart}.`;

  return createNotification({
    recipientId,
    eventId: event._id,
    action: "Promotion",
    message,
    entryId,
    teamId
  });
};

const notifyWithdrawal = async (recipientId, event, reason, teamName = null, entryId = null, teamId = null) => {
  const teamPart = teamName ? ` for team "${teamName}"` : "";
  const message = reason
    ? `Your registration for "${event.title}"${teamPart} has been withdrawn. Reason: ${reason}`
    : `Your registration for "${event.title}"${teamPart} has been withdrawn.`;

  return createNotification({
    recipientId,
    eventId: event._id,
    action: "Withdrawal",
    message,
    entryId,
    teamId
  });
};

const notifyInvitationReceived = async (recipientId, event, teamName, senderName, teamId = null) => {
  const message = `You have been invited by ${senderName} to join team "${teamName}" for "${event.title}".`;

  return createNotification({
    recipientId,
    eventId: event._id,
    action: "InvitationReceived",
    message,
    teamId
  });
};

const notifyInvitationRevoked = async (recipientId, event, teamName, senderName, teamId = null) => {
  const message = `The invitation from ${senderName} to join team "${teamName}" for "${event.title}" has been revoked.`;

  return createNotification({
    recipientId,
    eventId: event._id,
    action: "InvitationRevoked",
    message,
    teamId
  });
};

const notifyInvitationAccepted = async (senderId, event, teamName, recipientName, teamId = null) => {
  const message = `${recipientName} accepted your invitation to join team "${teamName}" for "${event.title}".`;

  return createNotification({
    recipientId: senderId,
    eventId: event._id,
    action: "InvitationAccepted",
    message,
    teamId
  });
};

const notifyInvitationDeclined = async (senderId, event, teamName, recipientName, teamId = null) => {
  const message = `${recipientName} declined your invitation to join team "${teamName}" for "${event.title}".`;

  return createNotification({
    recipientId: senderId,
    eventId: event._id,
    action: "InvitationDeclined",
    message,
    teamId
  });
};

const notifyExpiration = async (recipientId, event, action, detail = "", entryId = null, teamId = null) => {
  const message = detail
    ? `The ${action.toLowerCase()} for "${event.title}" has expired. ${detail}`
    : `The ${action.toLowerCase()} for "${event.title}" has expired.`;

  return createNotification({
    recipientId,
    eventId: event._id,
    action: "Expiration",
    message,
    entryId,
    teamId
  });
};

module.exports = {
  createNotification,
  notifyRegistrationDecision,
  notifyPromotion,
  notifyWithdrawal,
  notifyInvitationReceived,
  notifyInvitationRevoked,
  notifyInvitationAccepted,
  notifyInvitationDeclined,
  notifyExpiration,
  DIVISION_LABELS
};
