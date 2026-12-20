
const Venue = require("../models/Venue");
const SessionAllocation = require("../models/SessionAllocation");
const Event = require("../models/Event");
const mongoose = require("mongoose");
const AuditTrail = require("../models/AuditTrail");

const createVenue = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can manage venues." });
    }

    const { code, name, seats } = req.body;

    if (!code || !name || seats === undefined) {
      return res.status(400).json({ message: "Code, name and seats are required." });
    }

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Venue name cannot be empty." });
    }

    if (typeof seats !== "number" || !Number.isInteger(seats) || seats < 1) {
      return res.status(400).json({ message: "Seat count must be a positive whole number." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const existing = await Venue.findOne({ code: code.trim().toUpperCase() }).session(session);
    if (existing) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({ message: "Venue code already exists." });
    }

    const venue = await Venue.create([{ code: code.trim().toUpperCase(), name: name.trim(), seats }], { session });

    const venueDoc = venue[0];

    await AuditTrail.create([{
      event: null,
      actionType: "VenueCreated",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: null,
      afterValues: { code: venueDoc.code, name: venueDoc.name, seats: venueDoc.seats }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({ message: "Venue created successfully.", venue: venueDoc });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: "Venue code already exists." });
    }
    return res.status(500).json({ message: "Failed to create venue: " + error.message });
  }
};

const getAllVenues = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can view venues." });
    }

    const venues = await Venue.find({}).sort({ code: 1 });
    return res.status(200).json({ venues });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load venues: " + error.message });
  }
};

const getVenueById = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can view venues." });
    }

    const venue = await Venue.findById(req.params.id);
    if (!venue) {
      return res.status(404).json({ message: "Venue not found." });
    }

    return res.status(200).json({ venue });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load venue: " + error.message });
  }
};

const updateVenue = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can manage venues." });
    }

    const { name, seats } = req.body;

    session = await mongoose.startSession();
    session.startTransaction();

    const venue = await Venue.findById(req.params.id).session(session);
    if (!venue) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Venue not found." });
    }

    const before = { code: venue.code, name: venue.name, seats: venue.seats };

    if (name !== undefined) venue.name = name.trim();
    if (seats !== undefined) {
      if (typeof seats !== "number" || !Number.isInteger(seats) || seats < 1) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ message: "Seat count must be a positive whole number." });
      }

      const allocations = await SessionAllocation.find({ venue: venue._id }).session(session);
      if (allocations.length > 0) {
        const events = await Event.find({ _id: { $in: allocations.map(a => a.event) } }).session(session);
        const eventCodeMap = {};
        events.forEach(e => { eventCodeMap[e._id.toString()] = e.code; });

        for (const alloc of allocations) {
          const event = events.find(e => e._id.toString() === alloc.event.toString());
          const format = event ? event.format : "Workshop";
          const capacity = event ? event.capacity : 0;
          const requiredSeats = format === "Workshop" ? capacity : capacity * 4;
          if (seats < requiredSeats) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({
              message: `Cannot reduce capacity below ${requiredSeats} for event ${eventCodeMap[alloc.event.toString()] || alloc.event} (existing allocation requires ${requiredSeats} seats).`
            });
          }
        }
      }

      venue.seats = seats;
    }

    await venue.save({ session });

    await AuditTrail.create([{
      event: null,
      actionType: "VenueUpdated",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: before,
      afterValues: { code: venue.code, name: venue.name, seats: venue.seats }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({ message: "Venue updated successfully.", venue });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Failed to update venue: " + error.message });
  }
};

const deleteVenue = async (req, res) => {
  let session;
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only Admin can manage venues." });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const venue = await Venue.findById(req.params.id).session(session);
    if (!venue) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Venue not found." });
    }

    const allocations = await SessionAllocation.find({ venue: venue._id }).session(session);
    if (allocations.length > 0) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "Cannot delete venue with existing session allocations." });
    }

    await Venue.findByIdAndDelete(req.params.id).session(session);

    await AuditTrail.create([{
      event: null,
      actionType: "VenueDeleted",
      actor: req.user.userId,
      festivalTimestamp: new Date(),
      beforeValues: { code: venue.code, name: venue.name, seats: venue.seats },
      afterValues: null
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.status(200).json({ message: "Venue deleted successfully." });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (e) {}
      try { session.endSession(); } catch (e) {}
    }
    return res.status(500).json({ message: "Failed to delete venue: " + error.message });
  }
};

module.exports = {
  createVenue,
  getAllVenues,
  getVenueById,
  updateVenue,
  deleteVenue
};
