
const mongoose = require("mongoose");

const resultPublicationSchema = new mongoose.Schema(
  {
    competition: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true
    },

    version: {
      type: Number,
      required: true,
      min: 1
    },

    rankings: [
      {
        team: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Team",
          required: true
        },

        rank: {
          type: Number,
          required: true,
          min: 1
        },

        designAverage: {
          type: Number,
          required: true
        },

        executionAverage: {
          type: Number,
          required: true
        },

        impactAverage: {
          type: Number,
          required: true
        },

        finalScore: {
          type: Number,
          required: true
        },

        qualified: {
          type: Boolean,
          default: true
        },

        exclusionReason: {
          type: String,
          trim: true,
          default: null
        }
      }
    ],

    publishedAt: {
      type: Date,
      default: Date.now
    },

    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    firstPublishedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

resultPublicationSchema.index({ competition: 1, version: 1 }, { unique: true });

module.exports = mongoose.model("ResultPublication", resultPublicationSchema);
