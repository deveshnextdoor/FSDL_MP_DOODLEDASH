const mongoose = require("mongoose");

const gameSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true },
    players: [
      {
        name: String,
        score: { type: Number, default: 0 },
      },
    ],
    currentWord: String,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Game", gameSchema);
