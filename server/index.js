const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// ──── Word List ────
const words = [
  "cat", "dog", "car", "tree", "house", "phone",
  "sun", "moon", "fish", "bird", "star", "flower",
  "cake", "book", "hat", "shoe", "ball", "rain",
  "fire", "snow", "boat", "clock", "guitar", "pizza",
  "robot", "rocket", "banana", "umbrella", "butterfly", "elephant"
];

// ──── Game State (Room-based) ────
const rooms = {};

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 7).toUpperCase();
}

// ──── Timer Logic ────
function startTimer(roomCode) {
  const room = rooms[roomCode];
  if (!room) return;

  clearInterval(room.timerInterval);
  room.timeLeft = 60;
  
  io.to(roomCode).emit('timer_update', room.timeLeft);

  room.timerInterval = setInterval(() => {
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

  if (room.currentDrawerIndex === room.players.length - 1) {
    room.roundCount++;
  }

  if (room.roundCount > room.maxRounds) {
    endGame(roomCode);
    return;
  }

  room.currentDrawerIndex = (room.currentDrawerIndex + 1) % room.players.length;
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
}

// ──── Start a new turn ────
function startTurn(roomCode) {
  const room = rooms[roomCode];
  if (!room || room.players.length === 0) {
    if (room) room.turnActive = false;
    return;
  }

  if (room.currentDrawerIndex >= room.players.length) room.currentDrawerIndex = 0;
  
  const drawer = room.players[room.currentDrawerIndex];
  room.currentWord = words[Math.floor(Math.random() * words.length)];
  room.turnActive = true;

  console.log(`[${roomCode}] 🎯 NEW TURN: ${drawer.username} drawing ${room.currentWord}`);

  io.to(roomCode).emit('current_drawer', drawer);
  io.to(roomCode).emit('players_update', room.players);
  io.to(drawer.id).emit('your_word', room.currentWord);

  const hint = room.currentWord.split('').map(ch => ch === ' ' ? '  ' : ' _ ').join('');
  
  // Broadcast hint to everyone EXCEPT drawer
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

// ──── Socket.IO logic ────
io.on('connection', (socket) => {
  console.log('🔥 USER CONNECTED:', socket.id);

  socket.on('create_room', ({ username, avatar, rounds }) => {
    const roomCode = generateRoomCode();
    rooms[roomCode] = {
      players: [],
      currentDrawerIndex: 0,
      currentWord: "",
      turnActive: false,
      timeLeft: 60,
      timerInterval: null,
      roundCount: 1,
      maxRounds: rounds || 3,
    };

    socket.join(roomCode);
    socket.roomCode = roomCode;

    const player = { id: socket.id, username, avatar, score: 0 };
    rooms[roomCode].players.push(player);

    socket.emit('room_created', roomCode);
    io.to(roomCode).emit('players_update', rooms[roomCode].players);
    
    // Start game for the first player
    startTurn(roomCode);
  });

  socket.on('join_room', ({ roomCode, username, avatar }) => {
    const code = roomCode.toUpperCase();
    if (!rooms[code]) {
      socket.emit('error_message', 'Room does not exist');
      return;
    }

    socket.join(code);
    socket.roomCode = code;

    const player = { id: socket.id, username, avatar, score: 0 };
    rooms[code].players.push(player);

    io.to(code).emit('players_update', rooms[code].players);

    // Initial state for joiner
    const room = rooms[code];
    const drawer = room.players[room.currentDrawerIndex];
    socket.emit('current_drawer', drawer);

    if (room.currentWord && drawer.id !== socket.id) {
      const hint = room.currentWord.split('').map(ch => ch === ' ' ? '  ' : ' _ ').join('');
      socket.emit('word_hint', hint);
    }
  });

  socket.on('draw', (data) => {
    if (socket.roomCode) {
      socket.to(socket.roomCode).emit('receive_draw', data);
    }
  });

  socket.on('clear_canvas', () => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms[roomCode]) return;
    
    const room = rooms[roomCode];
    const drawer = room.players[room.currentDrawerIndex];
    if (drawer && drawer.id === socket.id) {
      io.to(roomCode).emit('clear_canvas');
    }
  });

  socket.on('send_message', ({ text, username }) => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms[roomCode]) return;

    const room = rooms[roomCode];
    const drawer = room.players[room.currentDrawerIndex];
    if (drawer && drawer.id === socket.id) return;

    const lowerText = text.toLowerCase().trim();
    const lowerWord = room.currentWord.toLowerCase().trim();

    if (room.turnActive && lowerWord && lowerText === lowerWord) {
      const player = room.players.find(p => p.id === socket.id);
      if (player) {
        player.score += room.timeLeft * 2;
      }
      io.to(roomCode).emit('players_update', room.players);
      io.to(roomCode).emit('correct_guess', { username, word: room.currentWord });

      setTimeout(() => {
        nextTurn(roomCode);
      }, 2000);
    } else {
      io.to(roomCode).emit('receive_message', { username, text, senderId: socket.id });
    }
  });

  socket.on('next_turn', () => {
    const roomCode = socket.roomCode;
    if (roomCode && rooms[roomCode]) {
      const room = rooms[roomCode];
      const drawer = room.players[room.currentDrawerIndex];
      if (drawer && drawer.id === socket.id) {
        nextTurn(roomCode);
      }
    }
  });

  socket.on('reset_game', () => {
    const roomCode = socket.roomCode;
    if (roomCode && rooms[roomCode]) {
      const room = rooms[roomCode];
      room.players.forEach(p => p.score = 0);
      room.currentDrawerIndex = 0;
      room.roundCount = 1;
      room.turnActive = true;
      io.to(roomCode).emit('players_update', room.players);
      io.to(roomCode).emit('clear_canvas');
      startTurn(roomCode);
    }
  });

  socket.on('leave_game', () => {
    handlePlayerRemoval(socket);
  });

  socket.on('disconnect', () => {
    handlePlayerRemoval(socket);
  });
});

function handlePlayerRemoval(socket) {
  const roomCode = socket.roomCode;
  if (!roomCode || !rooms[roomCode]) return;

  const room = rooms[roomCode];
  const index = room.players.findIndex(p => p.id === socket.id);
  if (index === -1) return;

  const wasDrawer = index === room.currentDrawerIndex;
  if (index < room.currentDrawerIndex) {
    room.currentDrawerIndex--;
  }

  room.players.splice(index, 1);

  if (room.players.length > 0) {
    if (room.currentDrawerIndex >= room.players.length) room.currentDrawerIndex = 0;
    io.to(roomCode).emit('players_update', room.players);

    if (wasDrawer) {
      io.to(roomCode).emit('clear_canvas');
      startTurn(roomCode);
    } else {
      io.to(roomCode).emit('current_drawer', room.players[room.currentDrawerIndex]);
    }
  } else {
    clearInterval(room.timerInterval);
    delete rooms[roomCode];
  }
  
  socket.leave(roomCode);
  socket.roomCode = null;
}

app.get('/', (req, res) => {
  res.send('Server is running with Rooms supported');
});

server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
