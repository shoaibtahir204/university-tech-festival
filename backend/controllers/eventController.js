
const Event = require("../models/Event");
const Festival = require("../models/Festival");
const Entry = require("../models/Entry");
const mongoose = require("mongoose");

const getRegistrationState = (event, festivalClock) => {
  if (event.status === "Canceled") {
    return "Canceled";
  }
  if (event.status !== "Published") {
    return "Draft";
  }

  if (festivalClock < event.openingAt) {
    return "Upcoming";
  }

  if (festivalClock < event.closingAt) {
    return "Open";
  }

  return "Closed";
};

const getEventRegistrationStats = async (eventId, session) => {
  const opts = session ? { session } : {};
  const [confirmed, waiting] = await Promise.all([
    Entry.countDocuments({ event: eventId, status: "Confirmed" }).session(session ? session : null),
    Entry.countDocuments({ event: eventId, status: "Waiting" }).session(session ? session : null)
  ]);
  return { confirmed, waiting };
};

const hasTooManyOverlappingCompetitions = async (event, session) => {
  if (event.format !== "Competition") {
    return false;
  }

  const existingEvents = await Event.find({
    organizer: event.organizer,
    format: "Competition",
    status: "Published",
    _id: { $ne: event._id }
  }).session(session ? session : null);

  const allEvents = [...existingEvents, event];

  const points = [];

  allEvents.forEach((item) => {
    points.push({
      time: new Date(item.openingAt).getTime(),
      change: 1
    });

    points.push({
      time: new Date(item.closingAt).getTime(),
      change: -1
    });
  });

  points.sort((a, b) => {
    if (a.time !== b.time) {
      return a.time - b.time;
    }

    return a.change - b.change;
  });

  let active = 0;

  for (const point of points) {
    active += point.change;

    if (active > 2) {
      return true;
    }
  }

  return false;
};

const createEvent = async (req, res) => {
  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({
        message: "Only organizers can create events."
      });
    }

    const {
      code,
      title,
      description,
      format,
      capacity,
      fee,
      openingAt,
      closingAt
    } = req.body;

    if (
      !code ||
      !title ||
      !description ||
      !format ||
      capacity === undefined ||
      fee === undefined ||
      !openingAt ||
      !closingAt
    ) {
      return res.status(400).json({
        message: "All event fields are required."
      });
    }

    const event = await Event.create({
      code: code.trim().toUpperCase(),
      title,
      description,
      format,
      capacity,
      fee,
      openingAt,
      closingAt,
      organizer: req.user.userId,
      status: "Draft"
    });

    return res.status(201).json({
      message: "Event created successfully.",
      event
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Event code already exists."
      });
    }

    return res.status(400).json({
      message: error.message
    });
  }
};

const getAllEvents = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    if (!festival) {
      return res.status(404).json({
        message: "Festival has not been configured yet."
      });
    }

    const festivalClock = festival.festivalClock;

    const {
      search = "",
      format,
      state,
      sort = "default",
      page = 1
    } = req.query;

    const filter = {
      status: "Published"
    };

    if (format && ["Workshop", "Competition"].includes(format)) {
      filter.format = format;
    }

    if (search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.title = {
        $regex: escapedSearch,
        $options: "i"
      };
    }

    let events = await Event.find(filter)
      .populate("organizer", "name");

    const eventObjects = await Promise.all(
      events.map(async (event) => {
        const eventObject = event.toObject();

        eventObject.registrationState = getRegistrationState(
          event,
          festivalClock
        );

        if (eventObject.status === "Published") {
          const stats = await getEventRegistrationStats(event._id);
          eventObject.occupancy = stats.confirmed;
          eventObject.vacancies = Math.max(0, event.capacity - stats.confirmed);
          eventObject.waitingListSize = stats.waiting;
        } else {
          eventObject.occupancy = 0;
          eventObject.vacancies = event.capacity;
          eventObject.waitingListSize = 0;
        }

        return eventObject;
      })
    );

    events = eventObjects;

    if (
      state &&
      ["Upcoming", "Open", "Closed"].includes(state)
    ) {
      events = events.filter(
        (event) => event.registrationState === state
      );
    }

    const codeDescending = (a, b) =>
      b.code.localeCompare(a.code);

    if (sort === "feeAsc") {
      events.sort((a, b) =>
        a.fee - b.fee || codeDescending(a, b)
      );
    } else if (sort === "feeDesc") {
      events.sort((a, b) =>
        b.fee - a.fee || codeDescending(a, b)
      );
    } else if (sort === "closingAsc") {
      events.sort((a, b) =>
        new Date(a.closingAt) - new Date(b.closingAt) ||
        codeDescending(a, b)
      );
    } else if (sort === "closingDesc") {
      events.sort((a, b) =>
        new Date(b.closingAt) - new Date(a.closingAt) ||
        codeDescending(a, b)
      );
    } else {
      const stateOrder = {
        Closed: 1,
        Open: 2,
        Upcoming: 3
      };

      events.sort((a, b) =>
        stateOrder[a.registrationState] -
          stateOrder[b.registrationState] ||
        new Date(a.closingAt) - new Date(b.closingAt) ||
        codeDescending(a, b)
      );
    }

    const totalCount = events.length;
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const limit = 6;
    const totalPages = Math.ceil(totalCount / limit);

    const paginatedEvents = events.slice(
      (currentPage - 1) * limit,
      currentPage * limit
    );

    return res.status(200).json({
      totalCount,
      currentPage,
      totalPages,
      limit,
      events: paginatedEvents
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to retrieve events."
    });
  }
};

const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate("organizer", "name");

    if (!event) {
      return res.status(404).json({
        message: "Event not found."
      });
    }

    const isOwner =
      req.user &&
      event.organizer._id.toString() === req.user.userId;

    const isAdmin = req.user?.role === "Admin";

    if (event.status === "Draft" && !isOwner && !isAdmin) {
      return res.status(403).json({
        message: "You are not authorized to access this event."
      });
    }

    const festival = await Festival.findOne();

    if (!festival) {
      return res.status(404).json({
        message: "Festival has not been configured yet."
      });
    }

    const eventObject = event.toObject();

    eventObject.registrationState = getRegistrationState(
      event,
      festival.festivalClock
    );

    if (eventObject.status === "Published") {
      const stats = await getEventRegistrationStats(event._id);
      eventObject.occupancy = stats.confirmed;
      eventObject.vacancies = Math.max(0, event.capacity - stats.confirmed);
      eventObject.waitingListSize = stats.waiting;
    } else {
      eventObject.occupancy = 0;
      eventObject.vacancies = event.capacity;
      eventObject.waitingListSize = 0;
    }

    return res.status(200).json({
      event: eventObject
    });
  } catch (error) {
    return res.status(400).json({
      message: "Invalid event ID."
    });
  }
};

const updateEvent = async (req, res) => {
  let session;

  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        message: "Event not found."
      });
    }

    if (
      event.organizer.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        message: "You can only update your own events."
      });
    }

    const festival = await Festival.findOne();

    if (!festival) {
      return res.status(404).json({
        message: "Festival has not been configured yet."
      });
    }

    const isOpen =
      event.status === "Published" &&
      festival.festivalClock >= event.openingAt;

    const allowedFields = isOpen
      ? ["title", "description"]
      : [
          "title",
          "description",
          "format",
          "capacity",
          "fee",
          "openingAt",
          "closingAt"
        ];

    const invalidFields = Object.keys(req.body).filter(
      (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
      return res.status(400).json({
        message: isOpen
          ? "Only title and description can be updated after opening."
          : "You cannot update these fields."
      });
    }

    if (Object.keys(req.body).length === 0) {
      return res.status(400).json({
        message: "Provide at least one field to update."
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const festivalWithSession = await Festival.findById(festival._id).session(session);

    if (!festivalWithSession) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({
        message: "Festival has not been configured yet."
      });
    }

    const eventWithSession = await Event.findById(req.params.id).session(session);

    if (!eventWithSession) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({
        message: "Event not found."
      });
    }

    if (eventWithSession.organizer.toString() !== req.user.userId) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({
        message: "You can only update your own events."
      });
    }

    const isOpenWithSession =
      eventWithSession.status === "Published" &&
      festivalWithSession.festivalClock >= eventWithSession.openingAt;

    const allowedFieldsWithSession = isOpenWithSession
      ? ["title", "description"]
      : [
          "title",
          "description",
          "format",
          "capacity",
          "fee",
          "openingAt",
          "closingAt"
        ];

    const invalidFieldsWithSession = Object.keys(req.body).filter(
      (field) => !allowedFieldsWithSession.includes(field)
    );

    if (invalidFieldsWithSession.length > 0) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        message: isOpenWithSession
          ? "Only title and description can be updated after opening."
          : "You cannot update these fields."
      });
    }

    allowedFieldsWithSession.forEach((field) => {
      if (req.body[field] !== undefined) {
        eventWithSession[field] = req.body[field];
      }
    });

    if (eventWithSession.status === "Published") {
      const hasConflict =
        await hasTooManyOverlappingCompetitions(eventWithSession, session);

      if (hasConflict) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          message: "This change would create more than two overlapping published competitions."
        });
      }
    }

    if (eventWithSession.status === "Canceled") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Canceled events cannot be edited." });
    }

    await eventWithSession.save({ session });

    if (eventWithSession.status === "Published") {
      festivalWithSession.publicationSequence += 1;
      await festivalWithSession.save({ session });
    }

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({
      message: "Event updated successfully.",
      event: eventWithSession
    });
  } catch (error) {
    if (session) {
      try {
        await session.abortTransaction();
      } catch (abortError) {
        // ignore abort errors
      }
      try {
        session.endSession();
      } catch (endError) {
        // ignore
      }
    }

    return res.status(400).json({
      message: error.message
    });
  }
};

const publishEvent = async (req, res) => {
  let session;

  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({
        message: "You can only publish your own events."
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const festival = await Festival.findOne().session(session);

    if (!festival) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({
        message: "Festival has not been configured yet."
      });
    }

    const eventWithSession = await Event.findById(req.params.id).session(session);

    if (!eventWithSession) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({
        message: "Event not found."
      });
    }

    if (eventWithSession.organizer.toString() !== req.user.userId) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({
        message: "You can only publish your own events."
      });
    }

    if (eventWithSession.status === "Published") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        message: "This event is already published."
      });
    }

    if (eventWithSession.status === "Canceled") {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Canceled events cannot be published." });
    }

    if (festival.festivalClock >= eventWithSession.openingAt) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        message: "An event can only be published before registration opens."
      });
    }

    const hasConflict =
      await hasTooManyOverlappingCompetitions(eventWithSession, session);

    if (hasConflict) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({
        message: "You cannot have more than two overlapping published competitions."
      });
    }

    eventWithSession.status = "Published";

    await eventWithSession.save({ session });

    festival.datesLocked = true;
    festival.publicationSequence += 1;
    await festival.save({ session });

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({
      message: "Event published successfully.",
      event: eventWithSession
    });
  } catch (error) {
    if (session) {
      try {
        await session.abortTransaction();
      } catch (abortError) {
        // ignore abort errors
      }
      try {
        session.endSession();
      } catch (endError) {
        // ignore
      }
    }

    return res.status(400).json({
      message: error.message
    });
  }
};

const unpublishEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        message: "Event not found."
      });
    }

    if (event.organizer.toString() !== req.user.userId) {
      return res.status(403).json({
        message: "You can only unpublish your own events."
      });
    }

    if (event.status !== "Published") {
      return res.status(400).json({
        message: "This event is not published."
      });
    }

    const festival = await Festival.findOne();

    if (!festival) {
      return res.status(404).json({
        message: "Festival has not been configured yet."
      });
    }

    if (festival.festivalClock >= event.openingAt) {
      return res.status(400).json({
        message: "An event can only be unpublished before registration opens."
      });
    }

    event.status = "Draft";

    await event.save();

    return res.status(200).json({
      message: "Event unpublished successfully.",
      event
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message
    });
  }
};

// Get Organizer's own events (Organizer only)
const getOrganizerEvents = async (req, res) => {
  try {
    if (req.user.role !== "Organizer") {
      return res.status(403).json({
        message: "Only organizers can view their own events."
      });
    }

    const festival = await Festival.findOne();

    if (!festival) {
      return res.status(404).json({
        message: "Festival has not been configured yet."
      });
    }

    const festivalClock = festival.festivalClock;

    const events = await Event.find({
      organizer: req.user.userId
    }).sort({ createdAt: -1 });

    const eventObjects = await Promise.all(
      events.map(async (event) => {
        const eventObject = event.toObject();

        eventObject.registrationState = getRegistrationState(
          event,
          festivalClock
        );

        if (eventObject.status === "Published") {
          const stats = await getEventRegistrationStats(event._id);
          eventObject.occupancy = stats.confirmed;
          eventObject.vacancies = Math.max(0, event.capacity - stats.confirmed);
          eventObject.waitingListSize = stats.waiting;
        } else {
          eventObject.occupancy = 0;
          eventObject.vacancies = event.capacity;
          eventObject.waitingListSize = 0;
        }

        return eventObject;
      })
    );

    return res.status(200).json({
      events: eventObjects
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to retrieve organizer events."
    });
  }
};

// Event stats for Admin (all events incl. drafts, states from stored clock)
const getEventStats = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Only Admin can view event stats."
      });
    }

    const festival = await Festival.findOne();
    const clock = festival ? festival.festivalClock : null;

    const events = await Event.find({}).lean();

    const total = events.length;
    const drafts = events.filter((e) => e.status === "Draft").length;
    const published = events.filter((e) => e.status === "Published");

    const upcoming = published.filter(
      (e) => clock && new Date(clock) < new Date(e.openingAt)
    ).length;
    const open = published.filter(
      (e) =>
        clock &&
        new Date(clock) >= new Date(e.openingAt) &&
        new Date(clock) < new Date(e.closingAt)
    ).length;
    const closed = published.filter(
      (e) => clock && new Date(clock) >= new Date(e.closingAt)
    ).length;

    return res.status(200).json({
      total,
      drafts,
      upcoming,
      open,
      closed
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to retrieve event stats."
    });
  }
};

module.exports = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  publishEvent,
  unpublishEvent,
  getOrganizerEvents,
  getEventStats
};
