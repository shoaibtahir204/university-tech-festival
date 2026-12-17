
const Festival = require("../models/Festival");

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

    festival.festivalClock = selectedClock;

    await festival.save();

    return res.status(200).json({
      message: "Festival clock advanced successfully",
      festival
    });

  } catch (error) {
    return res.status(500).json({
      message: "Failed to advance festival clock"
    });
  }
};

module.exports = {
  configureFestival,
  getFestival,
  advanceFestivalClock
};
