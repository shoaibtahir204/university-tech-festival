
const Festival = require("../models/Festival");
const Event = require("../models/Event");

const Entry = require("../models/Entry");
const Team = require("../models/Team");
const TeamInvitation = require("../models/TeamInvitation");
const User = require("../models/User");
const {
  notifyExpiration
} = require("../services/notificationService");

const isValidDateTime = (value) => {
  if (
    typeof value !== "string" ||
    !/(Z|[+-]\d{2}:\d{2})$/i.test(value)
  ) {
    return false;
  }

  const date = new Date(value);

  return (
    !Number.isNaN(date.getTime()) &&
    date.getUTCSeconds() === 0 &&
    date.getUTCMilliseconds() === 0
  );
};

const configureFestival = async (req, res) => {
  try {
    const { title, profileId, firstDate, festivalClock } = req.body;

    if (!title?.trim() || !profileId?.trim() || !firstDate || !festivalClock) {
      return res.status(400).json({
        message: "All festival fields are required"
      });
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!datePattern.test(firstDate)) {
      return res.status(400).json({
        message: "First date must use YYYY-MM-DD format"
      });
    }

    const [year, month, day] = firstDate.split("-").map(Number);
    const firstDay = new Date(Date.UTC(year, month - 1, day));

    if (
      firstDay.getUTCFullYear() !== year ||
      firstDay.getUTCMonth() !== month - 1 ||
      firstDay.getUTCDate() !== day
    ) {
      return res.status(400).json({
        message: "Invalid festival first date"
      });
    }

    if (!isValidDateTime(festivalClock)) {
      return res.status(400).json({
        message: "Invalid festival clock. Use a valid date-time with one-minute precision and timezone offset."
      });
    }

    const clock = new Date(festivalClock);

    const festivalStart = new Date(`${firstDate}T00:00:00+05:00`);

    if (clock >= festivalStart) {
      return res.status(400).json({
        message: "Initial festival clock must be before the first festival day"
      });
    }

    const existingFestival = await Festival.findOne();

    if (existingFestival) {
      return res.status(400).json({
        message: "Festival is already configured"
      });
    }

    const festival = await Festival.create({
      title: title.trim(),
      profileId: profileId.trim(),
      firstDate,
      festivalClock: clock,
      timeZone: "Asia/Karachi"
    });

    return res.status(201).json({
      message: "Festival configured successfully",
      festival
    });

  } catch (error) {
    return res.status(500).json({
      message: "Festival configuration failed"
    });
  }
};

const getFestival = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    if (!festival) {
      return res.status(404).json({
        message: "Festival has not been configured yet"
      });
    }

    return res.status(200).json(festival);

  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch festival"
    });
  }
};

const advanceFestivalClock = async (req, res) => {
  try {
    const { newClock } = req.body;

    if (!isValidDateTime(newClock)) {
      return res.status(400).json({
        message: "A valid new clock with one-minute precision is required"
      });
    }

    const festival = await Festival.findOne();

    if (!festival) {
      return res.status(404).json({
        message: "Festival has not been configured yet"
      });
    }

    const selectedClock = new Date(newClock);

    if (selectedClock <= festival.festivalClock) {
      return res.status(400).json({
        message: "New clock must be later than the current festival clock"
      });
    }

    const previousClock = new Date(festival.festivalClock);

    // Process every event closing time crossed by the clock advance.
    const closingEvents = await Event.find({
      status: "Published",
      closingAt: { $gt: previousClock, $lte: selectedClock }
    }).sort({ closingAt: 1 });

    for (const event of closingEvents) {
      // Find teams that have waiting entries for this event.
      const waitingEntries = await Entry.find({
        event: event._id,
        status: "Waiting"
      }).populate("team");

      const teamIds = new Set();
      for (const entry of waitingEntries) {
        // Expire the waiting-list entry.
        entry.status = "Expired";
        await entry.save();

        if (entry.team) {
          teamIds.add(entry.team._id.toString());
          // Notify each member of expiration.
          for (const m of entry.members) {
            await notifyExpiration(
              m.user,
              event,
              "Waiting-list entry",
              "Registration has closed.",
              entry._id,
              entry.team ? entry.team._id : null
            );
          }
        }
      }

      // Unlock teams that had waiting entries (waiting-list teams).
      for (const teamId of teamIds) {
        const team = await Team.findById(teamId);
        if (team && team.status === "Locked") {
          // A waiting registration stores its Entry ID on the team too. Unlock
          // it once closing has expired every waiting entry and no active entry remains.
          const hasActiveEntry = await Entry.exists({
            team: teamId,
            status: { $in: ["Confirmed", "Waiting"] }
          });
          if (!hasActiveEntry) {
            team.status = "Unlocked";
            team.entry = null;
            await team.save();
          }
        }
      }

      // Expire outstanding invitations for teams in this competition.
      const teamsOfEvent = await Team.find({ competition: event._id });
      const teamIdList = teamsOfEvent.map((t) => t._id);
      const expiredInvitations = await TeamInvitation.find({
        team: { $in: teamIdList },
        status: "Pending"
      })
        .populate("recipient", "name email")
        .populate("team", "name");

      await TeamInvitation.updateMany(
        { team: { $in: teamIdList }, status: "Pending" },
        { $set: { status: "Expired", expiredAt: event.closingAt, respondedAt: event.closingAt } }
      );

      // Notify recipients of invitations that expired at this event's close.
      for (const inv of expiredInvitations) {
        await notifyExpiration(
          inv.recipient._id.toString(),
          event,
          "Invitation",
          `The invitation to join "${inv.team.name}" has expired because registration closed.`,
          null,
          inv.team._id
        );
      }
    }

    festival.festivalClock = selectedClock;
    await festival.save();

    return res.status(200).json({
      message: "Festival clock advanced successfully.",
      festival,
      processedClosingEvents: closingEvents.map((e) => ({
        code: e.code,
        title: e.title,
        closingAt: e.closingAt
      }))
    });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to advance festival clock: " + error.message
    });
  }
};

module.exports = {
  configureFestival,
  getFestival,
  advanceFestivalClock
};
