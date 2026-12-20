const Entry = require("../models/Entry");
const Event = require("../models/Event");
const JudgeAssignment = require("../models/JudgeAssignment");
const SessionAllocation = require("../models/SessionAllocation");

const timeToMinutes = (value) => {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
};

const sessionsOverlap = (aStart, aEnd, bStart, bEnd) =>
  timeToMinutes(aStart) < timeToMinutes(bEnd) &&
  timeToMinutes(bStart) < timeToMinutes(aEnd);

const findParticipantConflict = async ({ eventId, memberIds, festivalDay, startTime, endTime, session }) => {
  if (!memberIds?.length) return null;
  const allocations = await SessionAllocation.find({ event: { $ne: eventId }, festivalDay })
    .session(session || null).lean();

  for (const allocation of allocations) {
    if (!sessionsOverlap(startTime, endTime, allocation.startTime, allocation.endTime)) continue;
    const entry = await Entry.findOne({
      event: allocation.event,
      status: "Confirmed",
      "members.user": { $in: memberIds }
    }).select("event members.user").session(session || null).lean();
    if (!entry) continue;
    const event = await Event.findById(allocation.event).select("code").session(session || null).lean();
    const conflictingMemberIds = entry.members
      .map((member) => member.user.toString())
      .filter((userId) => memberIds.some((id) => id.toString() === userId));
    return {
      event: event?.code || "Unknown",
      startTime: allocation.startTime,
      endTime: allocation.endTime,
      memberIds: conflictingMemberIds
    };
  }
  return null;
};

const findJudgeConflict = async ({ competitionId, festivalDay, startTime, endTime, session }) => {
  const assignments = await JudgeAssignment.find({ competition: competitionId })
    .select("judge").session(session || null).lean();
  const judgeIds = [...new Set(assignments.map((item) => item.judge.toString()))];
  if (!judgeIds.length) return null;

  const otherAssignments = await JudgeAssignment.find({
    competition: { $ne: competitionId },
    judge: { $in: judgeIds }
  }).populate("session").session(session || null);
  for (const assignment of otherAssignments) {
    const allocation = assignment.session;
    if (!allocation || allocation.festivalDay !== festivalDay ||
      !sessionsOverlap(startTime, endTime, allocation.startTime, allocation.endTime)) continue;
    const event = await Event.findById(assignment.competition).select("code").session(session || null).lean();
    return { event: event?.code || "Unknown", startTime: allocation.startTime, endTime: allocation.endTime };
  }
  return null;
};

module.exports = { timeToMinutes, sessionsOverlap, findParticipantConflict, findJudgeConflict };
