
const mongoose = require("mongoose");

const idempotencyKeySchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true
    },

    operation: {
      type: String,
      required: true,
      trim: true
    },

    actor: {
      type: String,
      required: true,
      trim: true
    },

    requestHash: {
      type: String,
      required: true,
      trim: true
    },

    response: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },

    statusCode: {
      type: Number,
      default: null
    },

    createdAt: {
      type: Date,
      default: Date.now,
      expires: 86400 * 7
    }
  },
  { timestamps: false }
);

module.exports = mongoose.model("IdempotencyKey", idempotencyKeySchema);
