const { io } = require('socket.io-client');

const SERVER_URL = 'http://localhost:5000';

async function runTest() {
  console.log('🚀 Starting Dynamic Difficulty Test...');

  const socket1 = io(SERVER_URL, { autoConnect: false });
  const socket2 = io(SERVER_URL, { autoConnect: false });

  let roomCode = '';
  let turnNumber = 0;

  socket1.on('connect', () => {
    console.log('✅ Player 1 connected');
    socket1.emit('create_room', { username: 'Player1', avatar: '😀', rounds: 5 });
  });

  socket1.on('room_created', (code) => {
    roomCode = code;
    console.log(`🏠 Room Created: ${roomCode}`);
    socket2.connect();
  });

  socket2.on('connect', () => {
    console.log('✅ Player 2 connected');
    socket2.emit('join_room', { roomCode, username: 'Player2', avatar: '😎' });
  });

  const handleTurnStart = (data) => {
    turnNumber++;
    const isPlayer2Drawer = (data.drawerName === 'Player2');
    console.log(`\n⏭️ TURN ${turnNumber} STARTED | Drawer: ${data.drawerName}`);
    
    // Server logs will show difficulty per startTurn log.
  };

  socket1.on('turn_started', handleTurnStart);
  socket2.on('turn_started', handleTurnStart);

  // Player 1 Drawer View
  socket1.on('your_word', (word) => {
    console.log(`[P1 Drawer] Setting up guess for P2. Word: ${word}`);
    // Auto-guess for P2
    setTimeout(() => {
        socket2.emit('send_message', { text: word, username: 'Player2' });
    }, 1000);
  });

  // Player 2 Drawer View
  socket2.on('your_word', (word) => {
    console.log(`[P2 Drawer] Word assigned: ${word}`);
    // P2 is now drawing. We just wait for next turn.
    setTimeout(() => {
        socket2.emit('next_turn');
    }, 2000);
  });

  socket2.on('correct_guess', ({ username, word }) => {
    if (username === 'Player2') {
        console.log(`🎉 Player 2 guessed correctly: ${word}`);
    }
  });

  socket1.connect();

  // Wait for 4 turns to see the medium transition
  setTimeout(() => {
    console.log('\n✅ TEST COMPLETE. CHECK SERVER LOGS TO OBSERVE TRANSITION TO MEDIUM DIFFICULTY!');
    socket1.disconnect();
    socket2.disconnect();
    process.exit(0);
  }, 15000);
}

runTest().catch(console.error);
