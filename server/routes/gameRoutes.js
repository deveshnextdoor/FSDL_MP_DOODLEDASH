const express = require('express');
const router = express.Router();
const Game = require('../models/Game');

// POST /api/games/create
router.post('/create', async (req, res) => {
  try {
    const { roomId, players } = req.body;
    
    if (!roomId) {
      return res.status(400).json({ error: 'roomId is required' });
    }

    const newGame = new Game({
      roomId,
      players: players || []
    });

    const savedGame = await newGame.save();
    res.status(201).json(savedGame);

  } catch (err) {
    console.error('Error creating game:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/games
router.get('/', async (req, res) => {
  try {
    const games = await Game.find();
    res.status(200).json(games);
  } catch (err) {
    console.error('Error fetching games:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/games/:roomId
router.get('/:roomId', async (req, res) => {
  try {
    const { roomId } = req.params;
    const game = await Game.findOne({ roomId });

    if (!game) {
      return res.status(404).json({ error: 'Game not found' });
    }

    res.status(200).json(game);
  } catch (err) {
    console.error('Error fetching game:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
