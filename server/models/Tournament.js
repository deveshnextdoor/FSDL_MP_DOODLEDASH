const mongoose = require("mongoose");

const tournamentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true
    },
    players: [{
      type: String
    }],
    rounds: [
      {
        roundNumber: Number,
        matches: [
          {
            player1: String,
            player2: String,
            winner: String
          }
        ]
      }
    ],
    currentRound: {
      type: Number,
      default: 1
    },
    winner: {
      type: String,
      default: null
    },
    status: {
      type: String,
      enum: ["waiting", "ongoing", "completed"],
      default: "waiting"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Tournament", tournamentSchema);
