
const Entry = require("../models/Entry");
const Team = require("../models/Team");
const TeamInvitation = require("../models/TeamInvitation");
const User = require("../models/User");
const Event = require("../models/Event");
const Festival = require("../models/Festival");
const mongoose = require("mongoose");
const crypto = require("crypto");
const {
  notifyRegistrationDecision,
  notifyPromotion,
  notifyWithdrawal
} = require("../services/notificationService");
const { generateInvoice } = require("../controllers/invoiceController");
const SessionAllocation = require("../models/SessionAllocation");
const Invoice = require("../models/Invoice");
const Payment = require("../models/Payment");
const AuditTrail = require("../models/AuditTrail");
const { findParticipantConflict } = require("../services/schedulingService");

const MAX_ALLOWANCE = 4;
const DIVISION_ORDER = { C: 0, A: 1, B: 2 };
const createEntryId = () => `E${crypto.randomUUID().replace(/-/g, "").toUpperCase()}`;

// Calculate confirmed entries count (allowance consumed) for a participant.
// Confirmed workshop = 1, confirmed competition membership = 1 each.
const getAllowance = async (userId, session) => {
  const confirmedWorkshops = await Entry.countDocuments({
    participant: userId,
    format: "Workshop",
    status: "Confirmed"
  }).session(session ? session : null);

  const confirmedCompetitions = await Entry.countDocuments({
    format: "Competition",
    status: "Confirmed",
    "members.user": userId
  }).session(session ? session : null);

  return confirmedWorkshops + confirmedCompetitions;
};

// Check whether a participant already has an active (Confirmed or Waiting) entry for an event.
const hasActiveEntryForEvent = async (userId, eventId, session) => {
  const existing = await Entry.findOne({
    participant: userId,
    event: eventId,
    status: { $in: ["Confirmed", "Waiting"] }
  }).session(session ? session : null);
  return !!existing;
};

// Get the registration state of an event relative to the festival clock.
const getEventRegistrationState = (event, festivalClock) => {
  if (event.status === "Canceled") return "Canceled";
  if (event.status !== "Published") return "Draft";
  if (festivalClock < event.openingAt) return "Upcoming";
  if (festivalClock < event.closingAt) return "Open";
  return "Closed";
};

// Sort waiting entries by division priority then submission time.
const sortWaitingByPriority = (entries) => {
  return [...entries].sort((a, b) => {
    const divA = DIVISION_ORDER[a.division] ?? 99;
    const divB = DIVISION_ORDER[b.division] ?? 99;
    if (divA !== divB) return divA - divB;
    const ta = new Date(a.submittedAt).getTime();
    const tb = new Date(b.submittedAt).getTime();
    if (ta !== tb) return ta - tb;
    return String(a._id).localeCompare(String(b._id));
  });
};

// Promote eligible waiting-list entries for a single event until vacancies are filled.
const promoteWaitingListForEvent = async (event, session) => {
  const confirmedCount = await Entry.countDocuments({
    event: event._id,
    status: "Confirmed"
  }).session(session ? session : null);

  let vacancies = event.capacity - confirmedCount;
  if (vacancies <= 0) return { promoted: [] };

  const promoted = [];
  const allocation = await SessionAllocation.findOne({ event: event._id }).session(session || null);

  while (vacancies > 0) {
    const waitingEntries = await Entry.find({
      event: event._id,
      status: "Waiting"
    })
      .populate("members.user", "name division email")
      .session(session ? session : null)
      .lean();

    if (waitingEntries.length === 0) break;

    const ordered = sortWaitingByPriority(waitingEntries);
    let promotedOne = false;

    for (const entry of ordered) {
      const blockingMembers = [];
      for (const m of entry.members) {
        const allowance = await getAllowance(m.user._id, session);
        if (allowance >= MAX_ALLOWANCE) {
          blockingMembers.push(m.user._id);
        }
      }

      if (blockingMembers.length > 0) {
        await Entry.findByIdAndUpdate(
          entry._id,
          { $set: { blockingMembers } },
          { session }
        );
        continue;
      }

      if (allocation) {
        const conflict = await findParticipantConflict({
          eventId: event._id,
          memberIds: entry.members.map((member) => member.user._id),
          festivalDay: allocation.festivalDay,
          startTime: allocation.startTime,
          endTime: allocation.endTime,
          session
        });
        if (conflict) {
          await Entry.findByIdAndUpdate(entry._id, {
            $set: { blockingMembers: conflict.memberIds }
          }, { session });
          continue;
        }
      }

      if (entry.blockingMembers && entry.blockingMembers.length > 0) {
        await Entry.findByIdAndUpdate(
          entry._id,
          { $set: { blockingMembers: [] } },
          { session }
        );
      }

      const entryDoc = await Entry.findById(entry._id)
        .session(session ? session : null);
      if (!entryDoc || entryDoc.status !== "Waiting") continue;

      let stillBlocked = false;
      const finalBlocking = [];
      for (const m of entryDoc.members) {
        const allowance = await getAllowance(m.user._id, session);
        if (allowance >= MAX_ALLOWANCE) {
          stillBlocked = true;
          finalBlocking.push(m.user._id);
        }
      }

      if (stillBlocked) {
        await Entry.findByIdAndUpdate(entry._id, {
          $set: { blockingMembers: finalBlocking }
        }, { session });
        continue;
      }

      entryDoc.status = "Confirmed";
      entryDoc.confirmedAt = new Date();
      entryDoc.blockingMembers = [];

      if (entryDoc.format === "Workshop") {
        entryDoc.allowanceConsumed = 1;
      } else {
        entryDoc.allowanceConsumed = entryDoc.members.length;
      }

      await entryDoc.save({ session });

      if (entryDoc.format === "Competition" && entryDoc.team) {
        await Team.findByIdAndUpdate(
          entryDoc.team,
          { $set: { status: "Locked" } },
          { session }
        );
      }

      await generateInvoice(entryDoc, session);

      const eventData = await Event.findById(event._id)
        .session(session ? session : null);
      for (const m of entryDoc.members) {
        let teamName = null;
        if (entryDoc.team) {
          const team = await Team.findById(entryDoc.team)
            .select("name")
            .session(session ? session : null);
          teamName = team ? team.name : null;
        }
        await notifyPromotion(m.user._id, eventData, teamName, entryDoc._id, entryDoc.team);
      }

      promoted.push(entryDoc);
      vacancies--;
      promotedOne = true;
      break;
    }

    if (!promotedOne) break;
  }

  return { promoted };
};

const settleGlobalWaitingList = async (festivalClock, session) => {
  const events = await Event.find({
    status: "Published",
    openingAt: { $lt: festivalClock },
    closingAt: { $gt: festivalClock }
  })
    .session(session ? session : null)
    .lean();

  const eventsWithVacancies = [];
  for (const event of events) {
    const confirmedCount = await Entry.countDocuments({
      event: event._id,
      status: "Confirmed"
    }).session(session ? session : null);
    if (confirmedCount < event.capacity) {
      eventsWithVacancies.push({ ...event, confirmedCount });
    }
  }

  eventsWithVacancies.sort((a, b) => {
    if (b.capacity !== a.capacity) return b.capacity - a.capacity;
    return String(a.code).localeCompare(String(b.code));
  });

  const results = [];
  for (const eventData of eventsWithVacancies) {
    const eventDoc = await Event.findById(eventData._id)
      .session(session ? session : null);
    const result = await promoteWaitingListForEvent(eventDoc, session);
    results.push({ event: eventDoc, promoted: result.promoted });
  }

  return results;
};

const registerForEvent = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({
        message: "Only participants can register for events."
      });
    }

    const participantId = req.user.userId;
    const { eventId, teamId } = req.body;

    if (!eventId) {
      return res.status(400).json({ message: "Event ID is required." });
    }

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID." });
    }

    const festival = await Festival.findOne();
    if (!festival) {
      return res.status(404).json({ message: "Festival has not been configured yet." });
    }

    const festivalClock = festival.festivalClock;

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found." });
    }

    const state = getEventRegistrationState(event, festivalClock);
    if (state !== "Open") {
      return res.status(400).json({ message: "Registration is not open for this event." });
    }

    if (await hasActiveEntryForEvent(participantId, eventId)) {
      return res.status(409).json({
        message: "You already have an active registration or waiting-list entry for this event."
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const eventWithSession = await Event.findById(eventId).session(session);
    if (
      !eventWithSession ||
      getEventRegistrationState(eventWithSession, festivalClock) !== "Open"
    ) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Registration is not open for this event." });
    }

    if (eventWithSession.format === "Workshop") {
      const allowance = await getAllowance(participantId, session);
      const confirmedCount = await Entry.countDocuments({
        event: eventWithSession._id,
        status: "Confirmed"
      }).session(session);

      const hasVacancy = confirmedCount < eventWithSession.capacity;
      if (hasVacancy && allowance >= MAX_ALLOWANCE) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          message: "You have reached the maximum of four confirmed entries."
        });
      }

      if (hasVacancy) {
        const allocation = await SessionAllocation.findOne({ event: eventWithSession._id }).session(session);
        if (allocation) {
          const conflict = await findParticipantConflict({
            eventId: eventWithSession._id,
            memberIds: [participantId],
            festivalDay: allocation.festivalDay,
            startTime: allocation.startTime,
            endTime: allocation.endTime,
            session
          });
          if (conflict) {
            await session.abortTransaction();
            session.endSession();
            return res.status(409).json({
              message: "You have a confirmed registration that overlaps this session.",
              conflict: { event: conflict.event, startTime: conflict.startTime, endTime: conflict.endTime }
            });
          }
        }
      }

      const status = hasVacancy ? "Confirmed" : "Waiting";

      const entry = await Entry.create(
        [
          {
            entryId: createEntryId(),
            event: eventWithSession._id,
            participant: participantId,
            format: "Workshop",
            status,
            division: req.user.division,
            submittedAt: new Date(),
            confirmedAt: status === "Confirmed" ? new Date() : null,
            allowanceConsumed: status === "Confirmed" ? 1 : 0,
            members: [{ user: participantId, role: "Captain" }],
            originalRoster: [{ user: participantId, role: "Captain" }],
            originalCaptain: participantId,
            blockingMembers: status === "Waiting" && allowance >= MAX_ALLOWANCE
              ? [participantId]
              : []
          }
        ],
        { session }
      );

      const entryDoc = entry[0];

      await notifyRegistrationDecision(
        participantId,
        eventWithSession,
        status,
        null,
        entryDoc._id
      );

      if (status === "Confirmed") {
        await generateInvoice(entryDoc, session);
      }

      await session.commitTransaction();
      session.endSession();

      return res.status(201).json({
        message: status === "Confirmed" ? "Registration confirmed." : "Event is full. You have been placed on the waiting list.",
        entry: {
          entryId: entryDoc.entryId,
          status: entryDoc.status,
          confirmedAt: entryDoc.confirmedAt,
          division: entryDoc.division
        }
      });
    } else {
      if (!teamId) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ message: "Team ID is required for competition registration." });
      }

      if (!mongoose.Types.ObjectId.isValid(teamId)) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ message: "Invalid team ID." });
      }

      const team = await Team.findById(teamId).session(session);
      if (!team) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({ message: "Team not found." });
      }

      if (team.competition.toString() !== eventWithSession._id.toString()) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ message: "Team does not belong to this competition." });
      }

      if (team.captain.toString() !== participantId) {
        await session.abortTransaction();
        session.endSession();
        return res.status(403).json({ message: "Only the team captain can submit the team registration." });
      }

      if (team.status !== "Unlocked") {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ message: "Team roster is locked and cannot be registered." });
      }

      const acceptedMembers = team.members.filter((m) => m.status === "accepted");
      if (acceptedMembers.length < 2 || acceptedMembers.length > 4) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          message: "A team must have between 2 and 4 accepted members to register."
        });
      }

      for (const m of acceptedMembers) {
        if (await hasActiveEntryForEvent(m.user.toString(), eventWithSession._id, session)) {
          await session.abortTransaction();
          session.endSession();
          return res.status(409).json({
            message: "A team member already has an active entry for this event."
          });
        }
      }

      const memberAllowances = {};
      let anyBlocked = false;
      for (const m of acceptedMembers) {
        const allowance = await getAllowance(m.user.toString(), session);
        memberAllowances[m.user.toString()] = allowance;
        if (allowance >= MAX_ALLOWANCE) anyBlocked = true;
      }

      const confirmedCount = await Entry.countDocuments({
        event: eventWithSession._id,
        status: "Confirmed"
      }).session(session);

      const hasVacancy = confirmedCount < eventWithSession.capacity;
      const allEligible = !anyBlocked && hasVacancy;
      if (allEligible) {
        const allocation = await SessionAllocation.findOne({ event: eventWithSession._id }).session(session);
        if (allocation) {
          const conflict = await findParticipantConflict({
            eventId: eventWithSession._id,
            memberIds: acceptedMembers.map((member) => member.user),
            festivalDay: allocation.festivalDay,
            startTime: allocation.startTime,
            endTime: allocation.endTime,
            session
          });
          if (conflict) {
            await session.abortTransaction();
            session.endSession();
            return res.status(409).json({
              message: "A team member has a confirmed registration that overlaps this session.",
              conflict: { event: conflict.event, startTime: conflict.startTime, endTime: conflict.endTime }
            });
          }
        }
      }
      const status = allEligible ? "Confirmed" : "Waiting";

      const captainUser = await User.findById(participantId);

      const entry = await Entry.create(
        [
          {
            entryId: createEntryId(),
            event: eventWithSession._id,
            participant: participantId,
            format: "Competition",
            team: team._id,
            status,
            division: captainUser.division,
            submittedAt: new Date(),
            confirmedAt: allEligible ? new Date() : null,
            allowanceConsumed: allEligible ? acceptedMembers.length : 0,
            members: acceptedMembers.map((m) => ({
              user: m.user,
              role: m.user.toString() === participantId ? "Captain" : "Member"
            })),
            originalRoster: acceptedMembers.map((m) => ({
              user: m.user,
              role: m.user.toString() === participantId ? "Captain" : "Member",
              joinedAt: m.joinedAt
            })),
            originalCaptain: participantId,
            blockingMembers: allEligible
              ? []
              : acceptedMembers
                .filter((m) => memberAllowances[m.user.toString()] >= MAX_ALLOWANCE)
                .map((m) => m.user)
          }
        ],
        { session }
      );

      const entryDoc = entry[0];

      await Team.findByIdAndUpdate(
        team._id,
        { $set: { status: "Locked", entry: entryDoc._id } },
        { session }
      );

      await TeamInvitation.updateMany(
        { team: team._id, status: "Pending" },
        { $set: { status: "Expired", expiredAt: new Date() } },
        { session }
      );

      for (const m of acceptedMembers) {
        if (status === "Confirmed") {
          await notifyRegistrationDecision(
            m.user.toString(), eventWithSession, "Confirmed", team.name, entryDoc._id, team._id
          );
        } else {
          await notifyRegistrationDecision(
            m.user.toString(), eventWithSession, "Waiting", team.name, entryDoc._id, team._id
          );
        }
      }

      if (status === "Confirmed") {
        await generateInvoice(entryDoc, session);
      }

      await session.commitTransaction();
      session.endSession();

      return res.status(201).json({
        message: status === "Confirmed" ? "Team registration confirmed." : "No vacancy available or a member has reached the entry limit. Your team has been placed on the waiting list.",
        entry: {
          entryId: entryDoc.entryId,
          status: entryDoc.status,
          confirmedAt: entryDoc.confirmedAt,
          team: team.name,
          blockingMembers: entryDoc.blockingMembers
        }
      });
    }
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Registration failed: " + error.message });
  }
};

const withdrawEntry = async (req, res) => {
  let session;
  try {
    const { entryId } = req.params;
    const { reason } = req.body;

    if (!entryId || typeof entryId !== "string") {
      return res.status(400).json({ message: "Invalid entry ID." });
    }

    const festival = await Festival.findOne();
    if (!festival) {
      return res.status(404).json({ message: "Festival not configured." });
    }

    const festivalClock = festival.festivalClock;

    session = await mongoose.startSession();
    session.startTransaction();

    const entry = await Entry.findOne({ entryId })
      .populate("event")
      .populate("members.user", "name email division")
      .session(session);

    if (!entry) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Entry not found." });
    }

    const event = entry.event;
    const isMember = entry.members.some(
      (m) => m.user._id.toString() === req.user.userId
    );
    const isCaptain =
      entry.originalCaptain &&
      entry.originalCaptain.toString() === req.user.userId;
    const isOrganizer =
      req.user.role === "Organizer" &&
      event.organizer &&
      event.organizer.toString() === req.user.userId;
    const isAdmin = req.user.role === "Admin";

    // Workshop: any member (the participant) may withdraw.
    // Competition: only the captain (or organizer/admin) may withdraw.
    const canWithdraw =
      isAdmin ||
      isOrganizer ||
      (entry.format === "Workshop" && isMember) ||
      (entry.format === "Competition" && isCaptain);

    if (!canWithdraw) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ message: "You are not authorized to withdraw this entry." });
    }

    if (entry.status === "Withdrawn") {
      await session.abortTransaction();
      session.endSession();
      return res.status(200).json({
        message: "Entry is already withdrawn.",
        entry: { entryId: entry.entryId, status: entry.status }
      });
    }

    const state = getEventRegistrationState(event, festivalClock);
    if (state !== "Open") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Cannot withdraw after registration closes." });
    }

    if (isOrganizer && !isAdmin && !reason) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Organizer withdrawal requires a reason." });
    }

    const wasConfirmed = entry.status === "Confirmed";
    const withdrawalType = isOrganizer && !isAdmin ? "Organizer" : "Voluntary";
    entry.status = "Withdrawn";
    entry.withdrawnAt = new Date();
    entry.withdrawalReason = reason || null;
    entry.withdrawalType = withdrawalType;
    entry.blockingMembers = [];

    if (wasConfirmed) {
      const invoice = await Invoice.findOne({ entry: entry._id }).session(session);
      if (invoice) {
        const refundEntitlement = withdrawalType === "Organizer"
          ? invoice.verifiedAmount
          : Math.round(invoice.verifiedAmount * 0.70 + 1e-9);
        const beforeFinancials = {
          refundEntitlement: invoice.refundEntitlement || 0,
          outstandingBalance: invoice.outstandingBalance,
          invoiceStatus: invoice.status
        };
        invoice.refundEntitlement = refundEntitlement;
        invoice.outstandingBalance = 0;
        invoice.status = "Voided";
        invoice.financialRevision += 1;
        await invoice.save({ session });
        await Payment.updateMany(
          { invoice: invoice._id, status: "Pending" },
          { $set: { status: "Voided", decidedAt: new Date(), decidedBy: req.user.userId } },
          { session }
        );
        await AuditTrail.create([{
          event: event._id,
          actionType: "WithdrawalFinancialsVoided",
          actor: req.user.userId,
          festivalTimestamp: festivalClock,
          beforeValues: beforeFinancials,
          afterValues: {
            refundEntitlement,
            outstandingBalance: invoice.outstandingBalance,
            invoiceStatus: invoice.status
          }
        }], { session });
      }
    }

    if (entry.format === "Competition" && entry.team) {
      await Team.findByIdAndUpdate(
        entry.team,
        { $set: { status: "Unlocked", entry: null } },
        { session }
      );
    }

    await entry.save({ session });

    const teamName =
      entry.format === "Competition" && entry.team
        ? (await Team.findById(entry.team).select("name")).name
        : null;

    for (const m of entry.members) {
      await notifyWithdrawal(
        m.user._id.toString(), event, reason, teamName, entry._id, entry.team
      );
    }

    await session.commitTransaction();
    session.endSession();

    try {
      await settleGlobalWaitingList(festivalClock);
    } catch (settleErr) {
      console.error("Waiting-list settlement failed:", settleErr.message);
    }

    return res.status(200).json({
      message: "Entry withdrawn successfully.",
      entry: {
        entryId: entry.entryId,
        status: entry.status,
        withdrawnAt: entry.withdrawnAt,
        wasConfirmed
      }
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Withdrawal failed: " + error.message });
  }
};

const getMyRegistrations = async (req, res) => {
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({ message: "Participants only." });
    }

    const userId = req.user.userId;

    const entries = await Entry.find({
      $or: [{ participant: userId }, { "members.user": userId }]
    })
      .populate("event", "code title format capacity closingAt status organizer")
      .populate("team", "name")
      .sort({ submittedAt: -1 });

    const confirmedWorkshops = await Entry.countDocuments({
      participant: userId,
      format: "Workshop",
      status: "Confirmed"
    });
    const confirmedCompetitions = await Entry.countDocuments({
      format: "Competition",
      status: "Confirmed",
      "members.user": userId
    });

    const confirmedEntryCount = confirmedWorkshops + confirmedCompetitions;
    const remainingAllowance = Math.max(0, MAX_ALLOWANCE - confirmedEntryCount);
    const waitingEntries = entries.filter((e) => e.status === "Waiting");

    return res.status(200).json({
      confirmedEntryCount,
      remainingAllowance,
      maxAllowance: MAX_ALLOWANCE,
      waitingListEntries: waitingEntries.map((e) => ({
        entryId: e.entryId,
        eventCode: e.event.code,
        eventTitle: e.event.title,
        format: e.format,
        status: e.status,
        submittedAt: e.submittedAt,
        confirmedAt: e.confirmedAt,
        team: e.team ? e.team.name : null
      })),
      registrations: entries.map((e) => ({
        entryId: e.entryId,
        eventCode: e.event.code,
        eventTitle: e.event.title,
        format: e.format,
        status: e.status,
        submittedAt: e.submittedAt,
        confirmedAt: e.confirmedAt,
        team: e.team ? e.team.name : null,
        withdrawalReason: e.withdrawalReason,
        withdrawnAt: e.withdrawnAt,
        blockingMembers: e.blockingMembers
      }))
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load registrations: " + error.message });
  }
};

const getEventRegistrations = async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID." });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found." });
    }

    if (
      event.organizer.toString() !== req.user.userId &&
      req.user.role !== "Admin"
    ) {
      return res.status(403).json({
        message: "You can only view registrations for your own events."
      });
    }

    const festival = await Festival.findOne();
    const festivalClock = festival ? festival.festivalClock : null;
    const state = getEventRegistrationState(event, festivalClock);

    const confirmedEntries = await Entry.find({
      event: eventId,
      status: "Confirmed"
    })
      .populate("members.user", "name email division")
      .populate("team", "name")
      .sort({ confirmedAt: 1 });

    const waitingEntries = await Entry.find({
      event: eventId,
      status: "Waiting"
    })
      .populate("members.user", "name email division")
      .populate("team", "name")
      .sort({ submittedAt: 1, _id: 1 });

    const orderedWaiting = sortWaitingByPriority(waitingEntries);

    const confirmedCount = confirmedEntries.length;
    const vacancies = Math.max(0, event.capacity - confirmedCount);

    return res.status(200).json({
      event: {
        code: event.code,
        title: event.title,
        format: event.format,
        capacity: event.capacity,
        occupancy: confirmedCount,
        vacancies,
        waitingListSize: waitingEntries.length,
        registrationState: state
      },
      confirmedEntries: confirmedEntries.map((e) => ({
        entryId: e.entryId,
        team: e.team ? e.team.name : null,
        captain: e.originalCaptain,
        members: e.members.map((m) => ({
          user: m.user._id,
          name: m.user.name,
          email: m.user.email,
          division: m.user.division,
          role: m.role
        })),
        confirmedAt: e.confirmedAt,
        submittedAt: e.submittedAt
      })),
      waitingClaims: orderedWaiting.map((e) => {
        const blockingMembers = (e.blockingMembers || []).map((id) => {
          const m = e.members.find((x) => x.user._id.toString() === id.toString());
          return m
            ? { user: m.user._id, name: m.user.name, division: m.user.division }
            : { user: id, name: "Unknown" };
        });
        return {
          entryId: e.entryId,
          team: e.team ? e.team.name : null,
          captain: e.originalCaptain,
          division: e.division,
          submittedAt: e.submittedAt,
          blockingMembers,
          members: e.members.map((x) => ({
            user: x.user._id,
            name: x.user.name,
            division: x.user.division,
            role: x.role
          }))
        };
      })
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load registrations: " + error.message });
  }
};

module.exports = {
  registerForEvent,
  withdrawEntry,
  getMyRegistrations,
  getEventRegistrations,
  promoteWaitingListForEvent,
  settleGlobalWaitingList,
  getAllowance,
  getEventRegistrationState,
  MAX_ALLOWANCE
};
