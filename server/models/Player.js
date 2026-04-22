const mongoose = require("mongoose");

const playerSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true },
    avatar: String,
    totalScore: { type: Number, default: 0 },
    gamesPlayed: { type: Number, default: 0 },
    lastActive: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Player", playerSchema);
