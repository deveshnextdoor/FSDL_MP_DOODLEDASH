require('dotenv').config();
console.log("MONGO_URI:", process.env.MONGO_URI);
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const Player = require('./models/Player');
const Room = require('./models/Room');
const Game = require('./models/Game');
const gameRoutes = require('./routes/gameRoutes');

// Connect Database (won't block server start on failure)
connectDB();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

const PORT = 5001;

app.use(cors());
app.use(express.json());
app.use("/api/games", gameRoutes);

// ──── API Routes ────
app.get('/api/leaderboard', async (req, res) => {
  try {
    const players = await Player.find().sort({ totalScore: -1 }).limit(10);
    res.json(players);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

app.get('/api/history', async (req, res) => {
  try {
    const games = await Game.find().sort({ createdAt: -1 }).limit(10);
    res.json(games);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// ──── Database Helper Methods ────
async function saveOrUpdatePlayer(username, avatar) {
  try {
    let player = await Player.findOne({ username });
    if (!player) {
      await Player.create({ username, avatar });
    } else {
      player.lastActive = Date.now();
      if (avatar) player.avatar = avatar;
      await player.save();
    }
  } catch (err) {
    console.error("Error saving/updating player:", err.message);
  }
}

async function addPlayerToRoomDB(roomCode, username) {
  try {
    await Room.findOneAndUpdate(
      { roomCode },
      { $push: { players: username } }
    );
  } catch (err) {
    console.error("Error adding player to room DB:", err.message);
  }
}

// ──── Theme-Based Word Pools ────
const THEMES = {
  animals: ["cat", "dog", "lion", "tiger", "elephant", "giraffe", "penguin", "dolphin", "rabbit", "butterfly"],
  food: ["pizza", "burger", "pasta", "cake", "sushi", "taco", "cookie", "donut", "banana", "watermelon"],
  movies: ["batman", "spiderman", "avengers", "joker", "frozen", "shrek", "minions", "ironman", "hulk", "thanos"],
  tech: ["laptop", "keyboard", "mouse", "server", "robot", "drone", "headphones", "camera", "printer", "satellite"],
  general: ["tree", "car", "house", "sun", "book", "clock", "umbrella", "bicycle", "mountain", "bridge"]
};

// ──── Dynamic Difficulty (legacy, used per-theme) ────
const WORDS = {
  easy: ["cat", "dog", "sun", "ball", "tree", "car", "house", "phone", "moon", "fish", "bird", "star", "flower", "cake", "book", "hat", "shoe", "rain", "fire", "snow"],
  medium: ["bicycle", "pizza", "camera", "guitar", "boat", "clock", "robot", "rocket", "banana", "umbrella", "butterfly", "elephant", "apple", "plane", "mountain", "ocean", "bridge"],
  hard: ["democracy", "microscope", "architecture", "volcano", "labyrinth", "symphony", "hieroglyph", "renaissance", "metamorphosis", "equilibrium"]
};

function getDifficulty(player) {
  if (!player) return "easy";
  if (player.correctGuesses >= 5) return "hard";
  if (player.correctGuesses >= 2) return "medium";
  return "easy";
}

// ──── Power-Up Helpers ────
function getRandomPowerUp(player) {
  const all = ["reveal", "clear", "double", "time"];

  // Avoid giving last 2 power-ups for better variety
  const history = (player && player.powerUpHistory) || [];
  const filtered = all.filter(p => !history.includes(p));
  const pool = filtered.length > 0 ? filtered : all;

  const selected = pool[Math.floor(Math.random() * pool.length)];

  // Track history (keep last 2)
  if (player) {
    if (!player.powerUpHistory) player.powerUpHistory = [];
    player.powerUpHistory.push(selected);
    if (player.powerUpHistory.length > 2) player.powerUpHistory.shift();
  }

  return selected;
}

function awardPowerUps(roomCode) {
  const room = rooms[roomCode];
  if (!room || room.players.length < 2) return;

  // Sort by score descending to find top 3
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  const top3Ids = sorted.slice(0, 3).map(p => p.id);

  room.players.forEach(p => {
    if (p.powerUp) return; // max 1 power-up
    if (top3Ids.includes(p.id)) {
      p.powerUp = getRandomPowerUp(p);
    } else if (Math.random() < 0.2) {
      p.powerUp = getRandomPowerUp(p);
    }
  });
}

// ──── Game State (No Global State besides the rooms container) ────
const rooms = {};

// Periodic Memory Monitoring (Log every 60s)
setInterval(() => {
  const mem = process.memoryUsage();
  console.log(`[SYS] 🧠 RAM: RSS ${Math.round(mem.rss / 1024 / 1024)}MB | Heap ${Math.round(mem.heapUsed / 1024 / 1024)}/${Math.round(mem.heapTotal / 1024 / 1024)}MB | Rooms: ${Object.keys(rooms).length}`);
}, 60000);

// Periodic Room Cleanup (Every 5 mins)
setInterval(() => {
  const now = Date.now();
  Object.keys(rooms).forEach(code => {
    const room = rooms[code];
    // Delete room if no REAL players for 10 minutes or if completely idle for 30 mins
    const realPlayers = room.players.filter(p => p.id !== "offline");
    if ((realPlayers.length === 0 && now - room.lastInteraction > 600000) || (now - room.lastInteraction > 1800000)) {
      console.log(`[SYS] 🧹 Cleanup: Deleting abandoned room ${code}`);
      clearInterval(room.timerInterval);
      delete rooms[code];
    }
  });
}, 300000);

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 7).toUpperCase();
}

// ──── Timer Logic ────
function startTimer(roomCode) {
  const room = rooms[roomCode];
  if (!room) return;

  clearInterval(room.timerInterval);
  room.timeLeft = 60;
  const turnIdAtStart = room.currentTurnId;

  io.to(roomCode).emit('timer_update', room.timeLeft);

  room.timerInterval = setInterval(() => {
    if (!rooms[roomCode] || rooms[roomCode].currentTurnId !== turnIdAtStart) {
      clearInterval(room.timerInterval);
      return;
    }

    room.timeLeft--;
    io.to(roomCode).emit('timer_update', room.timeLeft);

    if (room.timeLeft <= 0) {
      clearInterval(room.timerInterval);
      nextTurn(roomCode);
    }
  }, 1000);
}

// ──── Next Turn Logic ────
function nextTurn(roomCode) {
  const room = rooms[roomCode];
  if (!room) return;

  // Clear previous timer
  clearInterval(room.timerInterval);

  // Award power-ups at end of each turn
  awardPowerUps(roomCode);

  // If this was the last player in the list, increment round
  if (room.currentDrawerIndex >= room.players.length - 1) {
    room.currentDrawerIndex = 0;
    room.roundCount++;
  } else {
    room.currentDrawerIndex++;
  }

  // Check if game is over
  if (room.roundCount > room.maxRounds) {
    endGame(roomCode);
    return;
  }

  io.to(roomCode).emit('clear_canvas');
  startTurn(roomCode);
}

// ──── Game End Logic ────
function endGame(roomCode) {
  const room = rooms[roomCode];
  if (!room) return;

  clearInterval(room.timerInterval);
  room.turnActive = false;
  const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);
  io.to(roomCode).emit('game_over', sortedPlayers);

  // Save game result to MongoDB asynchronously
  (async () => {
    try {
      const playersData = sortedPlayers.map(p => ({
        username: p.username,
        score: p.score
      }));
      const winner = sortedPlayers.length > 0 ? sortedPlayers[0].username : '';

      await Game.create({
        roomId: roomCode,
        players: playersData,
        rounds: room.maxRounds,
        winner: winner,
        isActive: false
      });

      for (const p of sortedPlayers) {
        await Player.findOneAndUpdate(
          { username: p.username },
          {
            $inc: { totalScore: p.score, gamesPlayed: 1 },
            $set: { lastActive: Date.now() }
          }
        ).catch(err => console.error("Error updating player stats:", err));
      }
    } catch (err) {
      console.error("Error saving game to DB:", err.message);
    }
  })();
}

// ──── Start a New Turn ────
function startTurn(roomCode) {
  const room = rooms[roomCode];
  if (!room || room.players.length === 0) return;

  // Set the current drawer
  const drawer = room.players[room.currentDrawerIndex];
  if (!drawer) {
    room.currentDrawerIndex = 0;
    // Try again if still players
    if (room.players.length > 0) return startTurn(roomCode);
    return;
  }

  // Theme-Based Word Selection (overrides dynamic difficulty when theme is set)
  const roomTheme = room.theme || "general";
  const pool = THEMES[roomTheme];
  room.currentWord = pool[Math.floor(Math.random() * pool.length)];
  room.revealedIndices = []; // reset revealed letters each turn
  room.currentTurnId = Date.now(); // Unique ID for this turn
  room.lastInteraction = Date.now();

  // PHASE 4: Optional Word Update Integration
  try {
    Game.findOneAndUpdate(
      { roomId: roomCode },
      { currentWord: room.currentWord }
    ).catch(err => console.error("Game DB word update catch:", err.message));
  } catch (err) {
    console.error("Error updating word in DB:", err.message);
  }

  // Reset active effects at the start of each turn
  room.players.forEach(p => {
    if (p.activeEffects) p.activeEffects.doublePoints = false;
  });

  room.turnActive = true;

  console.log(`[${roomCode}] 🎯 ROUND ${room.roundCount} | DRAWER: ${drawer.username} | WORD: ${room.currentWord} (TurnID: ${room.currentTurnId})`);

  // Sync state to everyone
  io.to(roomCode).emit('current_drawer', drawer);
  io.to(roomCode).emit('players_update', room.players);

  // Specific view for drawer vs others
  io.to(drawer.id).emit('your_word', room.currentWord);

  const hint = room.currentWord.split('').map(ch => ch === ' ' ? '  ' : ' _ ').join('');
  room.players.forEach(p => {
    if (p.id !== drawer.id) {
      io.to(p.id).emit('word_hint', hint);
    }
  });

  io.to(roomCode).emit('turn_started', {
    drawerId: drawer.id,
    drawerName: drawer.username,
    wordLength: room.currentWord.length,
    round: room.roundCount,
    maxRounds: room.maxRounds
  });

  startTimer(roomCode);
}

// ──── Socket Interaction ────
io.on('connection', (socket) => {
  console.log('🔥 Socket connected:', socket.id);

  socket.on('create_room', ({ username, avatar, rounds, theme }) => {
    saveOrUpdatePlayer(username, avatar);
    const roomCode = generateRoomCode();

    // Save room data to MongoDB asynchronously
    try {
      Room.create({ roomCode, players: [username] }).catch(err => console.error("Room DB catch:", err.message));

      // PHASE 4: Create Game document
      Game.create({
        roomId: roomCode,
        players: [{ name: username, score: 0 }],
        isActive: true
      }).then(() => console.log("Game saved to DB"))
        .catch(err => console.error("Game DB create catch:", err.message));
    } catch (err) {
      console.error("Error saving room:", err.message);
    }
    // Validate theme — fallback to "general" if invalid
    const validTheme = THEMES[theme] ? theme : "general";
    rooms[roomCode] = {
      players: [],
      currentDrawerIndex: 0,
      currentWord: "",
      turnActive: false,
      timeLeft: 60,
      timerInterval: null,
      roundCount: 1,
      maxRounds: rounds || 3,
      theme: validTheme,
      currentTurnId: null,
      lastInteraction: Date.now()
    };

    socket.join(roomCode);
    socket.roomCode = roomCode;

    const player = { id: socket.id, username, avatar, score: 0, correctGuesses: 0, powerUp: null, activeEffects: { doublePoints: false }, powerUpHistory: [] };
    rooms[roomCode].players.push(player);

    socket.emit('room_created', roomCode);
    io.to(roomCode).emit('players_update', rooms[roomCode].players);
    io.to(roomCode).emit('room_info', {
      theme: rooms[roomCode].theme,
      rounds: rooms[roomCode].maxRounds
    });

    // Auto-start for the creator
    startTurn(roomCode);
  });

  socket.on('join_room', async ({ roomCode, username, avatar }) => {
    saveOrUpdatePlayer(username, avatar);
    const code = roomCode.toUpperCase();

    addPlayerToRoomDB(code, username);

    // PHASE 5: Server Restart Recovery (Re-hydration)
    if (!rooms[code]) {
      try {
        const dbGame = await Game.findOne({ roomId: code });
        if (dbGame && dbGame.isActive) {
          console.log(`[${code}] 🔄 Rehydrating room into memory from MongoDB...`);
          rooms[code] = {
            players: dbGame.players.map(p => ({
              id: "offline", 
              username: p.name,
              avatar: "", 
              score: p.score || 0,
              correctGuesses: 0,
              powerUp: null,
              activeEffects: { doublePoints: false },
              powerUpHistory: []
            })),
            currentDrawerIndex: 0,
            currentWord: dbGame.currentWord || "",
            turnActive: false,
            timeLeft: 60,
            timerInterval: null,
            roundCount: 1,
            maxRounds: 3,
            theme: "general",
            currentTurnId: null,
            lastInteraction: Date.now()
          };
          setTimeout(() => startTurn(code), 1000); // Try to passively start a turn
        } else {
          socket.emit('error_message', 'Room not found!');
          return;
        }
      } catch (err) {
        socket.emit('error_message', 'Room not found!');
        return;
      }
    }

    const room = rooms[code];
    socket.join(code);
    socket.roomCode = code;

    const existingPlayerIndex = room.players.findIndex(p => p.username === username);
    if (existingPlayerIndex !== -1) {
      // Restore their live socket id and update avatar (Reconnect / Re-hydration)
      room.players[existingPlayerIndex].id = socket.id;
      room.players[existingPlayerIndex].avatar = avatar;
    } else {
      const player = { id: socket.id, username, avatar, score: 0, correctGuesses: 0, powerUp: null, activeEffects: { doublePoints: false }, powerUpHistory: [] };
      room.players.push(player);

      // PHASE 4/5: Player Join Integration
      try {
        Game.findOneAndUpdate(
          { roomId: code },
          { $push: { players: { name: username, score: 0 } } }
        ).then(() => console.log("Player added to DB"))
         .catch(err => console.error("Game DB update catch:", err.message));
      } catch (err) {
        console.error("Error updating game in DB:", err.message);
      }
    }

    io.to(code).emit('players_update', room.players);

    // Send room info (theme) to the joining player
    socket.emit('room_info', {
      theme: room.theme,
      rounds: room.maxRounds
    });

    // Sync current game state for joiner
    const drawer = room.players[room.currentDrawerIndex];
    if (drawer) {
      socket.emit('current_drawer', drawer);
      if (room.currentWord) {
        const hint = room.currentWord.split('').map(ch => ch === ' ' ? '  ' : ' _ ').join('');
        socket.emit('word_hint', hint);
      }
    }
  });

  socket.on('draw', (data) => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms[roomCode]) return;

    const room = rooms[roomCode];
    const drawer = room.players[room.currentDrawerIndex];

    // ENFORCE DRAWING PERMISSION: Only drawer can draw
    if (drawer && socket.id === drawer.id) {
      socket.to(roomCode).emit('receive_draw', data);
    }
  });

  socket.on('clear_canvas', () => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms[roomCode]) return;

    const room = rooms[roomCode];
    const drawer = room.players[room.currentDrawerIndex];

    // ENFORCE PERMISSION: Only drawer can clear
    if (drawer && socket.id === drawer.id) {
      io.to(roomCode).emit('clear_canvas');
    }
  });

  socket.on('send_message', ({ text, username }) => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms[roomCode]) return;

    const room = rooms[roomCode];
    const drawer = room.players[room.currentDrawerIndex];

    // Drawer cannot guess
    if (drawer && drawer.id === socket.id) return;

    const lowerText = text.toLowerCase().trim();
    const lowerWord = room.currentWord?.toLowerCase().trim();

    if (room.turnActive && lowerWord && lowerText === lowerWord) {
      const player = room.players.find(p => p.id === socket.id);
      if (player) {
        let points = room.timeLeft * 2;
        // Apply double points if active
        if (player.activeEffects && player.activeEffects.doublePoints) {
          points *= 2;
          player.activeEffects.doublePoints = false;
          io.to(roomCode).emit('powerup_used', { type: 'double_applied', by: player.username });
        }
        player.score += points;
        player.correctGuesses++;

        // PHASE 5: Write-Through DB Update for Score
        try {
          Game.findOneAndUpdate(
            { roomId: roomCode, "players.name": player.username },
            { $inc: { "players.$.score": points } }
          ).catch(err => console.error("Game DB score sync catch:", err.message));
        } catch (err) {}
      }

      io.to(roomCode).emit('players_update', room.players);
      io.to(roomCode).emit('correct_guess', { username, word: room.currentWord });

      // Short delay before next turn to let people see the celebration
      clearInterval(room.timerInterval);
      const turnIdAtGuess = room.currentTurnId;
      setTimeout(() => {
        if (rooms[roomCode] && rooms[roomCode].currentTurnId === turnIdAtGuess) {
          nextTurn(roomCode);
        }
      }, 2000);
    } else {
      io.to(roomCode).emit('receive_message', { username, text, senderId: socket.id });
    }
  });

  socket.on('next_turn', () => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms[roomCode]) return;

    const room = rooms[roomCode];
    const drawer = room.players[room.currentDrawerIndex];
    if (drawer && drawer.id === socket.id) {
      nextTurn(roomCode);
    }
  });

  socket.on('reset_game', () => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms[roomCode]) return;

    const room = rooms[roomCode];
    room.players.forEach(p => {
      p.score = 0;
      p.correctGuesses = 0;
      p.powerUp = null;
      p.activeEffects = { doublePoints: false };
      p.powerUpHistory = [];
    });
    room.currentDrawerIndex = 0;
    room.roundCount = 1;
    io.to(roomCode).emit('players_update', room.players);
    io.to(roomCode).emit('clear_canvas');
    startTurn(roomCode);
  });

  // ──── Power-Up Usage ────
  socket.on('use_powerup', ({ type }) => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms[roomCode]) return;

    const room = rooms[roomCode];
    const player = room.players.find(p => p.id === socket.id);

    // Server-authoritative validation
    if (!player || player.powerUp !== type) return;
    if (!room.turnActive) return;

    // BLOCK drawer from using power-ups
    const drawer = room.players[room.currentDrawerIndex];
    if (drawer && socket.id === drawer.id) return;

    // REVEAL LETTER
    if (type === 'reveal') {
      const word = room.currentWord;
      if (!word) return;

      // Find indices that are still hidden
      const hiddenIndices = [];
      for (let i = 0; i < word.length; i++) {
        if (word[i] !== ' ' && !room.revealedIndices.includes(i)) {
          hiddenIndices.push(i);
        }
      }

      if (hiddenIndices.length > 0) {
        // Pick a random hidden index to reveal
        const revealIdx = hiddenIndices[Math.floor(Math.random() * hiddenIndices.length)];
        room.revealedIndices.push(revealIdx);

        // Build updated hint
        const newHint = word.split('').map((ch, i) => {
          if (ch === ' ') return '  ';
          if (room.revealedIndices.includes(i)) return ` ${ch.toUpperCase()} `;
          return ' _ ';
        }).join('');

        // Send updated hint to all guessers (not the drawer)
        const drawer = room.players[room.currentDrawerIndex];
        room.players.forEach(p => {
          if (p.id !== drawer?.id) {
            io.to(p.id).emit('word_hint_update', newHint);
          }
        });
      }
    }

    // CLEAR CANVAS
    if (type === 'clear') {
      io.to(roomCode).emit('clear_canvas');
    }

    // DOUBLE POINTS
    if (type === 'double') {
      if (!player.activeEffects) player.activeEffects = { doublePoints: false };
      player.activeEffects.doublePoints = true;
    }

    // EXTRA TIME
    if (type === 'time') {
      room.timeLeft += 10;
      io.to(roomCode).emit('timer_update', room.timeLeft);
    }

    // Consume power-up
    player.powerUp = null;

    // Notify everyone
    io.to(roomCode).emit('powerup_used', {
      type,
      by: player.username
    });

    // Update player state
    io.to(roomCode).emit('players_update', room.players);

    console.log(`[${roomCode}] ⚡ ${player.username} used power-up: ${type}`);
  });

  socket.on('leave_game', () => {
    handlePlayerRemoval(socket);
  });

  socket.on('disconnect', () => {
    handlePlayerRemoval(socket);
  });

  socket.on('ping_active', () => {
    if (socket.roomCode && rooms[socket.roomCode]) {
      rooms[socket.roomCode].lastInteraction = Date.now();
    }
  });
});

function handlePlayerRemoval(socket) {
  const roomCode = socket.roomCode;
  if (!roomCode || !rooms[roomCode]) return;

  const room = rooms[roomCode];
  const index = room.players.findIndex(p => p.id === socket.id);
  if (index === -1) return;

  // Remove player
  room.players.splice(index, 1);
  room.lastInteraction = Date.now();

  const realPlayers = room.players.filter(p => p.id !== "offline");

  if (realPlayers.length > 0) {
    // If removed player was before the current drawer, shift index back to maintain current drawer
    if (index < room.currentDrawerIndex) {
      room.currentDrawerIndex--;
    } else if (index === room.currentDrawerIndex) {
      // If removed player was the drawer, move to next turn immediately
      io.to(roomCode).emit('clear_canvas');
      // Adjust index if it went out of bounds
      if (room.currentDrawerIndex >= room.players.length) {
        room.currentDrawerIndex = 0;
      }
      startTurn(roomCode);
    }

    io.to(roomCode).emit('players_update', room.players);
  } else {
    // Cleanup room (all real players left)
    console.log(`[SYS] 🗑️ Closing room ${roomCode} (No real players remaining)`);
    clearInterval(room.timerInterval);
    delete rooms[roomCode];
  }
}

server.listen(PORT, () => {
  console.log(`🚀 Stabilized Server running on port ${PORT}`);
});
