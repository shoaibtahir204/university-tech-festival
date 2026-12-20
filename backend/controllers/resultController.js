
const Evaluation = require("../models/Evaluation");
const Team = require("../models/Team");
const Entry = require("../models/Entry");
const Attendance = require("../models/Attendance");
const Event = require("../models/Event");
const ResultPublication = require("../models/ResultPublication");
const mongoose = require("mongoose");
const AuditTrail = require("../models/AuditTrail");

const roundHalfUp2 = (value) => {
  return Math.round((value + 1e-9) * 100) / 100;
};

const isTeamQualified = async (teamId, attendanceRecord) => {
  const team = await Team.findById(teamId);
  if (!team) return { qualified: false, reason: "Team not found." };

  const acceptedMembers = team.members.filter(m => m.status === "accepted");
  if (acceptedMembers.length === 0) {
    return { qualified: false, reason: "No accepted members." };
  }

  const rosterOnAttendance = attendanceRecord.roster.map(r => r.user.toString());
  const captainId = team.captain.toString();

  if (!rosterOnAttendance.includes(captainId)) {
    return { qualified: false, reason: "Captain is not present." };
  }

  const captainPresent = attendanceRecord.roster.find(r => r.user.toString() === captainId);
  if (!captainPresent || captainPresent.decision !== "Present") {
    return { qualified: false, reason: "Captain is not present." };
  }

  const requiredPresent = Math.ceil(acceptedMembers.length * 0.75);

  let presentCount = 0;
  for (const m of acceptedMembers) {
    const attendanceEntry = attendanceRecord.roster.find(r => r.user.toString() === m.user.toString());
    if (attendanceEntry && attendanceEntry.decision === "Present") {
      presentCount++;
    }
  }

  if (presentCount < requiredPresent) {
    return { qualified: false, reason: `Only ${presentCount} of ${acceptedMembers.length} members present; ${requiredPresent} required.` };
  }

  return { qualified: true, reason: null };
};

const calculateResults = async (req, res) => {
  try {
    const { competitionId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(competitionId)) {
      return res.status(400).json({ message: "Invalid competition ID." });
    }

    const competition = await Event.findById(competitionId);
    if (!competition) {
      return res.status(404).json({ message: "Competition not found." });
    }

    if (competition.format !== "Competition") {
      return res.status(400).json({ message: "Results are only for competitions." });
    }

    const attendance = await Attendance.findOne({ event: competitionId });
    if (!attendance) {
      return res.status(400).json({ message: "Attendance not found for this competition." });
    }

    if (attendance.status !== "Finalized") {
      return res.status(400).json({ message: "Attendance must be finalized before results can be calculated." });
    }

    const teams = await Team.find({ competition: competitionId, status: "Locked" })
      .populate("captain", "name")
      .sort({ createdAt: 1 });

    if (teams.length === 0) {
      return res.status(200).json({
        competition: competitionId,
        message: "No locked teams found.",
        results: []
      });
    }

    const teamResults = [];

    for (const team of teams) {
      const qualification = await isTeamQualified(team._id, attendance);

      const evaluations = await Evaluation.find({
        competition: competitionId,
        team: team._id,
        isDraft: false
      }).sort({ version: -1 });

      const judgeIds = evaluations.map(e => e.judge.toString());
      const uniqueJudges = [...new Set(judgeIds)];

      let designAverage = 0;
      let executionAverage = 0;
      let impactAverage = 0;
      let finalScore = 0;
      let hasAllEvaluations = uniqueJudges.length >= 3;

      if (hasAllEvaluations && evaluations.length >= 3) {
        const latestByJudge = {};
        for (const e of evaluations) {
          latestByJudge[e.judge.toString()] = e;
        }

        const latestEvals = Object.values(latestByJudge);
        if (latestEvals.length >= 3) {
          const designSum = latestEvals.reduce((sum, e) => sum + (e.design || 0), 0);
          const executionSum = latestEvals.reduce((sum, e) => sum + (e.execution || 0), 0);
          const impactSum = latestEvals.reduce((sum, e) => sum + (e.impact || 0), 0);

          designAverage = designSum / latestEvals.length;
          executionAverage = executionSum / latestEvals.length;
          impactAverage = impactSum / latestEvals.length;

          finalScore = (designAverage * 0.20) + (executionAverage * 0.45) + (impactAverage * 0.35);
        }
      }

      const entry = await Entry.findOne({ team: team._id, status: "Confirmed" }).sort({ submittedAt: 1 });

      teamResults.push({
        team: {
          id: team._id,
          name: team.name,
          captain: team.captain
        },
        qualified: qualification.qualified,
        exclusionReason: qualification.qualified ? null : qualification.reason,
        designAverage: hasAllEvaluations ? roundHalfUp2(designAverage) : null,
        executionAverage: hasAllEvaluations ? roundHalfUp2(executionAverage) : null,
        impactAverage: hasAllEvaluations ? roundHalfUp2(impactAverage) : null,
        finalScore: hasAllEvaluations ? finalScore : null,
        finalScoreDisplay: hasAllEvaluations ? roundHalfUp2(finalScore).toFixed(2) : null,
        submittedAt: entry ? entry.submittedAt : null,
        evaluationCount: evaluations.length
      });
    }

    const eligibleTeams = teamResults.filter(t => t.qualified);

    eligibleTeams.sort((a, b) => {
      if (b.finalScore !== a.finalScore) {
        return b.finalScore - a.finalScore;
      }
      if (b.executionAverage !== a.executionAverage) {
        return b.executionAverage - a.executionAverage;
      }
      const ta = new Date(a.submittedAt || 0).getTime();
      const tb = new Date(b.submittedAt || 0).getTime();
      return ta - tb;
    });

    let rank = 1;
    for (const t of eligibleTeams) {
      t.rank = rank++;
    }

    const nonEligible = teamResults.filter(t => !t.qualified);
    nonEligible.forEach(t => { t.rank = null; });

    const allResults = [...eligibleTeams, ...nonEligible];

    return res.status(200).json({
      competition: {
        id: competition._id,
        code: competition.code,
        title: competition.title
      },
      attendanceFinalized: attendance.status === "Finalized",
      results: allResults
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to calculate results: " + error.message });
  }
};

module.exports = {
  calculateResults,
  roundHalfUp2,
  isTeamQualified
};
