const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const {
  sessionsOverlap,
  timeToMinutes
} = require("../services/schedulingService");

test("session time comparisons allow adjacent sessions and reject overlaps", () => {
  assert.equal(timeToMinutes("09:00"), 540);
  assert.equal(sessionsOverlap("09:00", "10:00", "10:00", "11:00"), false);
  assert.equal(sessionsOverlap("09:00", "10:00", "09:30", "10:30"), true);
});

test("API scheduling checks conflicts, stale versions and concurrent venue bookings", {
  skip: process.env.MONGODB_URI ? false : "Run with npm run test:isolated for a temporary MongoDB database"
}, async () => {
  const User = require("../models/User");
  const Festival = require("../models/Festival");
  const Event = require("../models/Event");
  const Venue = require("../models/Venue");
  const Entry = require("../models/Entry");
  const SessionAllocation = require("../models/SessionAllocation");
  const JudgeAssignment = require("../models/JudgeAssignment");
  const AuditTrail = require("../models/AuditTrail");
  const Notification = require("../models/Notification");
  const Team = require("../models/Team");
  const TeamInvitation = require("../models/TeamInvitation");
  const Invoice = require("../models/Invoice");
  const Payment = require("../models/Payment");
  const RefundInstallment = require("../models/RefundInstallment");
  const Attendance = require("../models/Attendance");

  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 12000 });
    await Promise.all([
      User, Festival, Event, Venue, Entry, SessionAllocation, JudgeAssignment, AuditTrail, Notification
    ].map((model) => model.syncIndexes()));

    const organizer = await User.create({
      name: "Test Organizer", email: "organizer@isolated.test", password: "test-password", role: "Organizer"
    });
    const participant = await User.create({
      name: "Test Participant", email: "participant@isolated.test", password: "test-password", role: "Participant", university: "Test", division: "A"
    });
    const judge = await User.create({
      name: "Test Judge", email: "judge@isolated.test", password: "test-password", role: "Judge"
    });
    const secondParticipant = await User.create({
      name: "Second Test Participant", email: "participant2@isolated.test", password: "test-password", role: "Participant", university: "Test", division: "C"
    });
    const thirdParticipant = await User.create({
      name: "Third Test Participant", email: "participant3@isolated.test", password: "test-password", role: "Participant", university: "Test", division: "B"
    });
    const admin = await User.create({
      name: "Test Admin", email: "admin@isolated.test", password: "test-password", role: "Admin"
    });
    await Festival.create({
      title: "Isolated Test Festival", profileId: "TEST-1", firstDate: "2026-12-21",
      festivalClock: new Date("2026-12-20T10:00:00.000Z"), timeZone: "Asia/Karachi"
    });
    const venues = await Venue.create([
      { code: "ROOM1", name: "Room One", seats: 100 },
      { code: "ROOM2", name: "Room Two", seats: 100 },
      { code: "ROOM3", name: "Room Three", seats: 100 }
    ]);
    const venueByCode = Object.fromEntries(venues.map((venue) => [venue.code, venue]));

    const eventByCode = {};
    for (const code of ["EVTA", "EVTB", "EVTC", "EVTD", "EVTE", "EVTF", "EVTG", "EVTCAN", "EVTATT"]) {
      eventByCode[code] = await Event.create({
        code, title: code, description: "Isolated scheduling test", format: code === "EVTB" ? "Workshop" : "Competition",
        capacity: 4, fee: 0,
        openingAt: new Date("2026-12-20T09:00:00.000Z"),
        closingAt: new Date("2026-12-21T09:00:00.000Z"),
        organizer: organizer._id, status: "Published"
      });
    }

    process.env.JWT_SECRET = process.env.JWT_SECRET || "isolated-test-secret";
    const token = jwt.sign({ userId: organizer._id.toString() }, process.env.JWT_SECRET, { expiresIn: "10m" });
    const participantToken = jwt.sign({ userId: participant._id.toString() }, process.env.JWT_SECRET, { expiresIn: "10m" });
    const secondParticipantToken = jwt.sign({ userId: secondParticipant._id.toString() }, process.env.JWT_SECRET, { expiresIn: "10m" });
    const thirdParticipantToken = jwt.sign({ userId: thirdParticipant._id.toString() }, process.env.JWT_SECRET, { expiresIn: "10m" });
    const adminToken = jwt.sign({ userId: admin._id.toString() }, process.env.JWT_SECRET, { expiresIn: "10m" });
    const app = require("../api/index");
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const schedule = async (code, venueCode, startTime, endTime, version) => {
      const response = await fetch(`${base}/api/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          eventId: eventByCode[code]._id,
          venueId: venueByCode[venueCode]._id,
          festivalDay: 1,
          startTime,
          endTime,
          ...(version === undefined ? {} : { version })
        })
      });
      const result = { status: response.status, body: await response.json() };
      console.log(`schedule ${code} ${startTime}-${endTime}: ${result.status}${result.body.message ? ` (${result.body.message})` : ""}`);
      return result;
    };

    const first = await schedule("EVTA", "ROOM1", "9:00", "10:00");
    assert.equal(first.status, 201);
    assert.equal(first.body.allocation.startTime, "09:00");

    const stale = await schedule("EVTA", "ROOM1", "11:00", "12:00", 0);
    assert.equal(stale.status, 409);
    let allocation = await SessionAllocation.findOne({ event: eventByCode.EVTA._id });
    assert.equal(allocation.startTime, "09:00");
    assert.equal(allocation.endTime, "10:00");

    assert.equal((await schedule("EVTB", "ROOM1", "09:30", "10:30")).status, 409);
    assert.equal((await schedule("EVTB", "ROOM2", "09:30", "10:30")).status, 201);
    assert.equal((await schedule("EVTC", "ROOM1", "10:00", "11:00")).status, 201);

    const allocations = await Promise.all([
      schedule("EVTF", "ROOM3", "13:00", "14:00"),
      schedule("EVTG", "ROOM3", "13:30", "14:30")
    ]);
    assert.equal(allocations.filter((result) => result.status === 201).length, 1);
    assert.equal(allocations.filter((result) => result.status === 409).length, 1);

    await Entry.create({
      entryId: "TEST-CONFIRMED-A", event: eventByCode.EVTA._id, participant: participant._id,
      format: "Competition", status: "Confirmed", division: "A", submittedAt: new Date(),
      confirmedAt: new Date(), members: [{ user: participant._id, role: "Captain" }],
      originalRoster: [{ user: participant._id, role: "Captain" }], originalCaptain: participant._id
    });
    await Entry.create({
      entryId: "TEST-CONFIRMED-D", event: eventByCode.EVTD._id, participant: participant._id,
      format: "Competition", status: "Confirmed", division: "A", submittedAt: new Date(),
      confirmedAt: new Date(), members: [{ user: participant._id, role: "Captain" }],
      originalRoster: [{ user: participant._id, role: "Captain" }], originalCaptain: participant._id
    });

    const registrationConflict = await fetch(`${base}/api/registrations/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${participantToken}` },
      body: JSON.stringify({ eventId: eventByCode.EVTB._id })
    });
    assert.equal(registrationConflict.status, 409);
    assert.equal((await registrationConflict.json()).conflict.event, "EVTA");

    assert.equal((await schedule("EVTD", "ROOM2", "12:00", "13:00")).status, 201);
    const participantConflict = await schedule("EVTD", "ROOM3", "09:30", "10:30", 1);
    assert.equal(participantConflict.status, 409);
    assert.equal(participantConflict.body.conflict.type, "ParticipantConflict");
    allocation = await SessionAllocation.findOne({ event: eventByCode.EVTD._id });
    assert.equal(allocation.startTime, "12:00");

    const existingAttendanceSession = await SessionAllocation.findOne({ event: eventByCode.EVTA._id });
    await Attendance.create({
      event: eventByCode.EVTA._id,
      session: existingAttendanceSession._id,
      venue: existingAttendanceSession.venue,
      festivalDay: existingAttendanceSession.festivalDay,
      startTime: existingAttendanceSession.startTime,
      endTime: existingAttendanceSession.endTime,
      status: "Open",
      openedBy: organizer._id,
      openedAt: new Date()
    });
    const blockedCancel = await fetch(`${base}/api/cancellations/${eventByCode.EVTA._id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ reason: "test" })
    });
    assert.equal(blockedCancel.status, 400);
    assert.equal((await Event.findById(eventByCode.EVTA._id)).status, "Published");

    const canceledEvent = eventByCode.EVTCAN;
    const canceledAllocation = await SessionAllocation.create({
      event: canceledEvent._id,
      venue: venueByCode.ROOM1._id,
      festivalDay: 2,
      startTime: "09:00",
      endTime: "10:00",
      version: 1
    });
    const activeTeam = await Team.create({
      name: "Active Team", competition: canceledEvent._id, captain: participant._id,
      members: [
        { user: participant._id, status: "accepted" },
        { user: secondParticipant._id, status: "accepted" }
      ], status: "Locked"
    });
    const waitingTeam = await Team.create({
      name: "Waiting Team", competition: canceledEvent._id, captain: secondParticipant._id,
      members: [{ user: secondParticipant._id, status: "accepted" }], status: "Locked"
    });
    const withdrawnTeam = await Team.create({
      name: "Withdrawn Team", competition: canceledEvent._id, captain: thirdParticipant._id,
      members: [{ user: thirdParticipant._id, status: "accepted" }], status: "Unlocked"
    });
    const activeEntry = await Entry.create({
      entryId: "CANCEL-ACTIVE", event: canceledEvent._id, participant: participant._id,
      format: "Competition", team: activeTeam._id, status: "Confirmed", division: "A",
      submittedAt: new Date(), confirmedAt: new Date(),
      members: [
        { user: participant._id, role: "Captain" },
        { user: secondParticipant._id, role: "Member" }
      ],
      originalRoster: [
        { user: participant._id, role: "Captain" },
        { user: secondParticipant._id, role: "Member" }
      ], originalCaptain: participant._id
    });
    const waitingEntry = await Entry.create({
      entryId: "CANCEL-WAITING", event: canceledEvent._id, participant: secondParticipant._id,
      format: "Competition", team: waitingTeam._id, status: "Waiting", division: "C",
      submittedAt: new Date(), members: [{ user: secondParticipant._id, role: "Captain" }],
      originalRoster: [{ user: secondParticipant._id, role: "Captain" }], originalCaptain: secondParticipant._id
    });
    const withdrawnEntry = await Entry.create({
      entryId: "CANCEL-WITHDRAWN", event: canceledEvent._id, participant: thirdParticipant._id,
      format: "Competition", team: withdrawnTeam._id, status: "Withdrawn", division: "B",
      submittedAt: new Date(), withdrawnAt: new Date(), withdrawalType: "Voluntary",
      members: [{ user: thirdParticipant._id, role: "Captain" }],
      originalRoster: [{ user: thirdParticipant._id, role: "Captain" }], originalCaptain: thirdParticipant._id
    });
    activeTeam.entry = activeEntry._id;
    waitingTeam.entry = waitingEntry._id;
    await Promise.all([activeTeam.save(), waitingTeam.save()]);
    await TeamInvitation.create({
      competition: canceledEvent._id, team: activeTeam._id, sender: participant._id,
      recipient: thirdParticipant._id, status: "Pending"
    });
    await JudgeAssignment.create({ competition: canceledEvent._id, judge: judge._id, session: canceledAllocation._id });

    const activeInvoice = await Invoice.create({
      entry: activeEntry._id, event: canceledEvent._id, participant: participant._id,
      originalFee: 1000, discountPercentage: 0, discountAmount: 0, finalCharge: 1000,
      confirmedAt: activeEntry.confirmedAt, registrationWindowStart: canceledEvent.openingAt,
      registrationWindowEnd: canceledEvent.closingAt, verifiedAmount: 300,
      outstandingBalance: 700, status: "PartiallyPaid"
    });
    const activeVerifiedPayment = await Payment.create({
      invoice: activeInvoice._id, entry: activeEntry._id, participant: participant._id,
      reference: "CANCEL-VERIFIED", amount: 300, status: "Verified", submittedAt: new Date()
    });
    const pendingPayment = await Payment.create({
      invoice: activeInvoice._id, entry: activeEntry._id, participant: participant._id,
      reference: "CANCEL-PENDING", amount: 700, status: "Pending", submittedAt: new Date()
    });
    const withdrawnInvoice = await Invoice.create({
      entry: withdrawnEntry._id, event: canceledEvent._id, participant: thirdParticipant._id,
      originalFee: 200, discountPercentage: 0, discountAmount: 0, finalCharge: 200,
      confirmedAt: withdrawnEntry.submittedAt, registrationWindowStart: canceledEvent.openingAt,
      registrationWindowEnd: canceledEvent.closingAt, verifiedAmount: 200,
      refundEntitlement: 140, outstandingBalance: 0, status: "Voided"
    });
    const withdrawnVerifiedPayment = await Payment.create({
      invoice: withdrawnInvoice._id, entry: withdrawnEntry._id, participant: thirdParticipant._id,
      reference: "CANCEL-OLD-VERIFIED", amount: 200, status: "Verified", submittedAt: new Date()
    });
    await RefundInstallment.create({
      entry: withdrawnEntry._id, invoice: withdrawnInvoice._id, transactionId: "CANCEL-REFUND-OLD",
      amount: 50, settledBy: admin._id
    });

    const cancelResponse = await fetch(`${base}/api/cancellations/${canceledEvent._id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ reason: "Integration cancellation test" })
    });
    assert.equal(cancelResponse.status, 200);
    assert.equal((await Event.findById(canceledEvent._id)).status, "Canceled");
    assert.equal((await Entry.findById(activeEntry._id)).status, "Withdrawn");
    assert.equal((await Entry.findById(waitingEntry._id)).status, "Withdrawn");
    assert.equal((await Entry.findById(withdrawnEntry._id)).withdrawalType, "Voluntary");
    assert.equal(await SessionAllocation.countDocuments({ event: canceledEvent._id }), 0);
    assert.equal(await JudgeAssignment.countDocuments({ competition: canceledEvent._id }), 0);
    assert.equal((await TeamInvitation.findOne({ competition: canceledEvent._id })).status, "Expired");
    assert.equal((await Payment.findById(pendingPayment._id)).status, "Voided");
    assert.equal((await Payment.findById(activeVerifiedPayment._id)).status, "Verified");
    assert.equal((await Payment.findById(withdrawnVerifiedPayment._id)).status, "Verified");
    assert.equal((await Invoice.findById(activeInvoice._id)).refundEntitlement, 300);
    assert.equal((await Invoice.findById(activeInvoice._id)).outstandingBalance, 0);
    assert.equal((await Invoice.findById(withdrawnInvoice._id)).refundEntitlement, 200);
    assert.equal(await Notification.countDocuments({ event: canceledEvent._id }), 4);

    const publicCancellations = await fetch(`${base}/api/cancellations/public`);
    assert.equal(publicCancellations.status, 200);
    assert.equal((await publicCancellations.json()).cancellations.length, 1);
    const repeatedCancel = await fetch(`${base}/api/cancellations/${canceledEvent._id}`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ reason: "repeat" })
    });
    assert.equal(repeatedCancel.status, 400);

    const teamStatement = await fetch(`${base}/api/invoices/entry/${activeEntry.entryId}`, {
      headers: { Authorization: `Bearer ${secondParticipantToken}` }
    });
    assert.equal(teamStatement.status, 200);
    assert.equal((await teamStatement.json()).invoice.refundEntitlement, 300);

    const refundRequests = await Promise.all(["CANCEL-REFUND-100A", "CANCEL-REFUND-100B"].map((transactionId) =>
      fetch(`${base}/api/finance/refunds/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ entryId: withdrawnEntry._id, transactionId, amount: 100 })
      })
    ));
    assert.equal(refundRequests.filter((response) => response.status === 201).length, 1);
    const totalRefunded = await RefundInstallment.aggregate([
      { $match: { entry: withdrawnEntry._id } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    assert.ok(totalRefunded[0].total <= 200);

    const reopen = await fetch(`${base}/api/events/${canceledEvent._id}/publish`, {
      method: "PATCH", headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(reopen.status, 400);

    const eventCAllocation = await SessionAllocation.findOne({ event: eventByCode.EVTC._id });
    const eventEAllocation = await SessionAllocation.create({
      event: eventByCode.EVTE._id,
      venue: venueByCode.ROOM2._id,
      festivalDay: 1,
      startTime: "12:00",
      endTime: "13:00",
      version: 1
    });
    await JudgeAssignment.create({ competition: eventByCode.EVTC._id, judge: judge._id, session: eventCAllocation._id });
    await JudgeAssignment.create({ competition: eventByCode.EVTE._id, judge: judge._id, session: eventEAllocation._id });
    const judgeConflict = await schedule("EVTE", "ROOM2", "10:30", "11:30", 1);
    assert.equal(judgeConflict.status, 409);
    allocation = await SessionAllocation.findOne({ event: eventByCode.EVTE._id });
    assert.equal(allocation.startTime, "12:00");

    const teamResponse = await fetch(`${base}/api/teams`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${thirdParticipantToken}` },
      body: JSON.stringify({ competitionId: eventByCode.EVTE._id, name: "Integration Team" })
    });
    assert.equal(teamResponse.status, 201);
    const teamBody = await teamResponse.json();
    const teamId = teamBody.team.id;
    assert.equal(teamBody.team.captain, thirdParticipant._id.toString());
    assert.equal(teamBody.team.members.length, 1);

    const invitationResponse = await fetch(`${base}/api/invitations/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${thirdParticipantToken}` },
      body: JSON.stringify({ teamId, recipientEmail: secondParticipant.email })
    });
    assert.equal(invitationResponse.status, 201);
    assert.equal(await Notification.countDocuments({ event: eventByCode.EVTE._id, action: "InvitationReceived" }), 1);
    const invitationBody = await invitationResponse.json();
    const duplicateInvitation = await fetch(`${base}/api/invitations/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${thirdParticipantToken}` },
      body: JSON.stringify({ teamId, recipientEmail: secondParticipant.email })
    });
    assert.equal(duplicateInvitation.status, 409);

    const acceptInvitation = await fetch(`${base}/api/invitations/${invitationBody.invitation.id}/accept`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secondParticipantToken}` }
    });
    assert.equal(acceptInvitation.status, 200);
    const acceptedTeam = await Team.findById(teamId);
    assert.equal(acceptedTeam.members.filter((member) => member.status === "accepted").length, 2);
    assert.equal(await Notification.countDocuments({ event: eventByCode.EVTE._id, action: "InvitationAccepted" }), 1);
    const teamRegistrationBody = { eventId: eventByCode.EVTE._id, teamId };
    const teamRegistration = await fetch(`${base}/api/registrations/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${thirdParticipantToken}` },
      body: JSON.stringify(teamRegistrationBody)
    });
    assert.equal(teamRegistration.status, 201);
    const teamRegistrationResult = await teamRegistration.json();
    const duplicateRegistration = await fetch(`${base}/api/registrations/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${thirdParticipantToken}` },
      body: JSON.stringify(teamRegistrationBody)
    });
    assert.equal(duplicateRegistration.status, 409);
    assert.equal(
      await Entry.countDocuments({ event: eventByCode.EVTE._id, status: { $in: ["Confirmed", "Waiting"] } }),
      1
    );

    const teamMemberInvoice = await fetch(`${base}/api/invoices/entry/${teamRegistrationResult.entry.entryId}`, {
      headers: { Authorization: `Bearer ${secondParticipantToken}` }
    });
    assert.equal(teamMemberInvoice.status, 200);

    const sentHistory = await fetch(`${base}/api/invitations/history`, {
      headers: { Authorization: `Bearer ${thirdParticipantToken}` }
    });
    assert.equal(sentHistory.status, 200);
    assert.ok((await sentHistory.json()).invitations.some((item) => item.id === invitationBody.invitation.id));

    const queueEvent = await Event.create({
      code: "EVTQUEUE",
      title: "Queue Promotion Workshop",
      description: "Capacity one waiting-list integration test",
      format: "Workshop",
      capacity: 1,
      fee: 0,
      openingAt: new Date("2026-12-20T09:00:00.000Z"),
      closingAt: new Date("2026-12-21T09:00:00.000Z"),
      organizer: organizer._id,
      status: "Published"
    });
    const registerQueueEntry = (token) => fetch(`${base}/api/registrations/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ eventId: queueEvent._id })
    });
    const firstQueueRegistration = await registerQueueEntry(thirdParticipantToken);
    assert.equal(firstQueueRegistration.status, 201);
    const firstQueueBody = await firstQueueRegistration.json();
    const secondQueueRegistration = await registerQueueEntry(secondParticipantToken);
    assert.equal(secondQueueRegistration.status, 201);
    const secondQueueBody = await secondQueueRegistration.json();
    assert.equal(secondQueueBody.entry.status, "Waiting");

    const firstWithdrawal = await fetch(`${base}/api/registrations/${firstQueueBody.entry.entryId}/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${thirdParticipantToken}` },
      body: JSON.stringify({ reason: "test vacancy promotion" })
    });
    const firstWithdrawalBody = await firstWithdrawal.json();
    assert.equal(firstWithdrawal.status, 200, JSON.stringify(firstWithdrawalBody));
    const promotedEntry = await Entry.findOne({ entryId: secondQueueBody.entry.entryId });
    assert.equal(promotedEntry.status, "Confirmed");
    assert.equal(await Notification.countDocuments({ event: queueEvent._id, action: "Promotion" }), 1);
  } finally {
    if (server) {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        "notifications",
        "audittrails",
        "judgeassignments",
        "sessionallocations",
        "entries",
        "teaminvitations",
        "teams",
        "invoices",
        "payments",
        "refundinstallments",
        "attendances",
        "events",
        "venues",
        "festivals",
        "users"
      ].map((collectionName) =>
        mongoose.connection.db.collection(collectionName).deleteMany({})
      ));
      await mongoose.disconnect();
    }
  }
});
