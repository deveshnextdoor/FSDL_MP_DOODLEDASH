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

app.use(cors());
app.use(express.json());

// ──── Word List ────
const words = [
  "cat", "dog", "car", "tree", "house", "phone", "sun", "moon", "fish", "bird", 
  "star", "flower", "cake", "book", "hat", "shoe", "ball", "rain", "fire", "snow", 
  "boat", "clock", "guitar", "pizza", "robot", "rocket", "banana", "umbrella", 
  "butterfly", "elephant", "apple", "plane", "mountain", "ocean", "bridge"
];

// ──── Game State (No Global State besides the rooms container) ────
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
    if (!rooms[roomCode]) {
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

  room.currentWord = words[Math.floor(Math.random() * words.length)];
  room.turnActive = true;

  console.log(`[${roomCode}] 🎯 ROUND ${room.roundCount} | DRAWER: ${drawer.username} | WORD: ${room.currentWord}`);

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
    
    // Auto-start for the creator
    startTurn(roomCode);
  });

  socket.on('join_room', ({ roomCode, username, avatar }) => {
    const code = roomCode.toUpperCase();
    if (!rooms[code]) {
      socket.emit('error_message', 'Room not found!');
      return;
    }

    const room = rooms[code];
    socket.join(code);
    socket.roomCode = code;

    const player = { id: socket.id, username, avatar, score: 0 };
    room.players.push(player);

    io.to(code).emit('players_update', room.players);
    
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
        player.score += room.timeLeft * 2;
      }
      
      io.to(roomCode).emit('players_update', room.players);
      io.to(roomCode).emit('correct_guess', { username, word: room.currentWord });

      // Short delay before next turn to let people see the celebration
      clearInterval(room.timerInterval);
      setTimeout(() => {
        if (rooms[roomCode]) nextTurn(roomCode);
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
    room.players.forEach(p => p.score = 0);
    room.currentDrawerIndex = 0;
    room.roundCount = 1;
    io.to(roomCode).emit('players_update', room.players);
    io.to(roomCode).emit('clear_canvas');
    startTurn(roomCode);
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
  
  // Remove player
  room.players.splice(index, 1);

  if (room.players.length > 0) {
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
    // Cleanup room
    clearInterval(room.timerInterval);
    delete rooms[roomCode];
  }
}

server.listen(PORT, () => {
  console.log(`🚀 Stabilized Server running on port ${PORT}`);
});
