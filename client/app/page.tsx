"use client";

import { useEffect, useState } from 'react';
import { socket } from '@/lib/socket';
import PlayerList from '@/components/PlayerList';
import CanvasBoard from '@/components/CanvasBoard';
import ChatBox from '@/components/ChatBox';
import ThemeToggle from '@/components/ThemeToggle';

export type Player = { id: string, username: string, avatar: string, score: number };

const AVATARS = ['😀', '😎', '🤖', '👻', '🐱', '🐸', '🐵', '🦄'];

export default function Home() {
  const [inGame, setInGame] = useState(false);
  const [username, setUsername] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [roomCode, setRoomCode] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentDrawer, setCurrentDrawer] = useState<Player | null>(null);
  const [word, setWord] = useState('');
  const [wordHint, setWordHint] = useState('');
  const [timeLeft, setTimeLeft] = useState(60);
  const [round, setRound] = useState(1);
  const [maxRounds, setMaxRounds] = useState(3);
  const [selectedRounds, setSelectedRounds] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const [finalPlayers, setFinalPlayers] = useState<Player[]>([]);

  useEffect(() => {
    const onConnect = () => console.log('✅ CONNECTED:', socket.id);
    const onDisconnect = () => console.log('Disconnected from server');
    
    const onPlayersUpdate = (updatedPlayers: Player[]) => {
      setPlayers(updatedPlayers);
    };
    
    const onCurrentDrawer = (drawer: Player | null) => {
      setCurrentDrawer(drawer);
    };
    
    const onYourWord = (secretWord: string) => {
      setWord(secretWord);
      setWordHint('');
    };
    
    const onWordHint = (hint: string) => {
      setWordHint(hint);
      setWord('');
    };
    
    const onTurnStarted = (data: { drawerId: string, drawerName: string, wordLength: number, round: number, maxRounds: number }) => {
      setRound(data.round);
      if (data.maxRounds) setMaxRounds(data.maxRounds);
    };
    
    const onTimerUpdate = (time: number) => {
      setTimeLeft(time);
    };
    
    const onGameOver = (players: Player[]) => {
      setGameOver(true);
      setFinalPlayers(players);
    };

    const onRoomCreated = (code: string) => {
      setRoomCode(code);
      setInGame(true);
    };

    const onError = (msg: string) => {
      alert(msg);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('players_update', onPlayersUpdate);
    socket.on('current_drawer', onCurrentDrawer);
    socket.on('your_word', onYourWord);
    socket.on('word_hint', onWordHint);
    socket.on('turn_started', onTurnStarted);
    socket.on('timer_update', onTimerUpdate);
    socket.on('game_over', onGameOver);
    socket.on('room_created', onRoomCreated);
    socket.on('error_message', onError);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('players_update', onPlayersUpdate);
      socket.off('current_drawer', onCurrentDrawer);
      socket.off('your_word', onYourWord);
      socket.off('word_hint', onWordHint);
      socket.off('turn_started', onTurnStarted);
      socket.off('timer_update', onTimerUpdate);
      socket.off('game_over', onGameOver);
      socket.off('room_created', onRoomCreated);
      socket.off('error_message', onError);
    };
  }, []);

  const handleCreateRoom = () => {
    if (!username.trim()) return alert("Please enter a username");
    socket.emit('create_room', { username, avatar, rounds: selectedRounds });
  };

  const handleJoinRoom = () => {
    if (!username.trim()) return alert("Please enter a username");
    if (!roomCodeInput.trim()) return alert("Please enter a room code");
    setRoomCode(roomCodeInput.toUpperCase());
    socket.emit('join_room', { roomCode: roomCodeInput, username, avatar });
    setInGame(true);
  };

  const isMyTurn = socket.id === currentDrawer?.id;

  // ── GAME VIEW ──
  if (inGame) {
    return (
      <main className="min-h-screen flex flex-col font-sans p-4 relative overflow-hidden">
        {/* Animated background blobs */}
        <div className="fixed inset-0 -z-10 pointer-events-none">
          <div className="blob absolute top-[-10%] left-[-10%] w-96 h-96 rounded-full bg-indigo-300 dark:bg-indigo-800" />
          <div className="blob absolute bottom-[-10%] right-[-5%] w-80 h-80 rounded-full bg-sky-300 dark:bg-sky-900" style={{ animationDelay: '7s' }} />
          <div className="blob absolute top-[40%] right-[20%] w-64 h-64 rounded-full bg-violet-200 dark:bg-violet-950" style={{ animationDelay: '14s' }} />
        </div>

        {/* Top Bar */}
        <header className="glass w-full rounded-2xl shadow-lg p-5 flex justify-between items-center mb-6">
          <h1 className="text-3xl font-extrabold text-indigo-500 dark:text-indigo-400 tracking-tight drop-shadow-sm">
            DoodleDash!
          </h1>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest text-sm hidden sm:inline">
              Room:
            </span>
            <span className="bg-indigo-100/80 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 px-4 py-2 rounded-xl font-bold tracking-widest border border-indigo-200/50 dark:border-indigo-700/50 text-lg uppercase">
              {roomCode}
            </span>
            <button
              onClick={() => {
                setInGame(false);
                setWord('');
                setWordHint('');
                socket.emit('leave_game');
              }}
              className="px-4 py-2 rounded-xl font-bold bg-slate-100/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-500 dark:hover:text-red-400 border border-slate-200/50 dark:border-slate-700/50 hover:border-red-200 dark:hover:border-red-800 transition-all uppercase tracking-wider text-sm shadow-sm"
            >
              Leave
            </button>
          </div>
        </header>

        {/* Main 3-column layout */}
        <div className="flex-1 w-full grid grid-cols-1 lg:grid-cols-[250px_1fr_300px] gap-6 items-stretch h-auto lg:h-[calc(100vh-140px)] min-h-[600px]">
          <PlayerList players={players} currentDrawerId={currentDrawer?.id} />
          <CanvasBoard
            currentDrawer={currentDrawer}
            word={isMyTurn ? word : ''}
            wordHint={!isMyTurn ? wordHint : ''}
            timeLeft={timeLeft}
            round={round}
            maxRounds={maxRounds}
          />
          <ChatBox isDrawer={isMyTurn} username={username} />
        </div>

        {gameOver && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-4">
            <div className="glass max-w-2xl w-full rounded-2xl shadow-2xl p-8 flex flex-col items-center text-center">
              <h2 className="text-4xl font-extrabold text-indigo-400 mb-2 uppercase tracking-tighter">
                Game Over!
              </h2>
              <div className="text-6xl mb-6">🏆</div>
              
              <div className="w-full mb-8">
                <h3 className="text-xl font-bold text-slate-300 mb-4 uppercase tracking-widest">Final Leaderboard</h3>
                <div className="flex flex-col gap-3">
                  {finalPlayers.map((p, index) => (
                    <div key={p.id} className={`flex items-center justify-between p-4 rounded-xl border ${
                      index === 0 
                        ? 'bg-amber-500/20 border-amber-500/50 text-amber-100' 
                        : 'bg-white/5 border-slate-700 text-slate-300'
                    }`}>
                      <div className="flex items-center gap-4">
                        <span className="text-2xl font-black w-8">#{index + 1}</span>
                        <span className="text-3xl">{p.avatar}</span>
                        <span className="text-xl font-bold">{p.username}</span>
                        {index === 0 && <span className="bg-amber-500 text-amber-950 text-xs font-black px-2 py-0.5 rounded uppercase">Winner</span>}
                      </div>
                      <span className="text-2xl font-black text-indigo-400">{p.score} pts</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => {
                  setGameOver(false);
                  socket.emit('reset_game');
                }}
                className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-extrabold uppercase tracking-wide py-4 px-6 rounded-2xl shadow-[0_6px_0_0_rgba(67,56,202,1)] transition-all text-xl"
              >
                Play Again
              </button>
            </div>
          </div>
        )}
      </main>
    );
  }

  // ── LOGIN VIEW ──
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 font-sans relative overflow-hidden">
      {/* Animated background blobs */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="blob absolute top-[10%] left-[15%] w-80 h-80 rounded-full bg-indigo-300 dark:bg-indigo-900" />
        <div className="blob absolute bottom-[10%] right-[10%] w-72 h-72 rounded-full bg-pink-200 dark:bg-pink-950" style={{ animationDelay: '7s' }} />
        <div className="blob absolute top-[50%] left-[60%] w-64 h-64 rounded-full bg-sky-200 dark:bg-sky-950" style={{ animationDelay: '14s' }} />
      </div>

      <div className="absolute top-6 right-6 z-10">
        <ThemeToggle />
      </div>

      <div className="glass max-w-md w-full rounded-2xl shadow-2xl p-8">
        <h1 className="text-5xl font-extrabold text-center mb-8 text-indigo-500 dark:text-indigo-400 drop-shadow-sm tracking-tight">
          DoodleDash!
        </h1>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label htmlFor="username" className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider ml-1">
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your playful name..."
              className="w-full px-4 py-3 rounded-xl border border-slate-200/80 dark:border-slate-600/50 bg-white/80 dark:bg-slate-800/80 focus:border-indigo-400 dark:focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-900/50 outline-none transition-all text-lg font-medium text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider ml-1">
              Choose Avatar
            </label>
            <div className="flex flex-wrap justify-center gap-3 bg-white/40 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/50 dark:border-slate-700/30">
              {AVATARS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => setAvatar(emoji)}
                  className={`text-3xl w-12 h-12 rounded-full flex items-center justify-center transition-all ${avatar === emoji
                    ? 'bg-indigo-100 dark:bg-indigo-900/60 border-2 border-indigo-400 dark:border-indigo-500 shadow-sm scale-110'
                    : 'hover:scale-110 hover:bg-white/60 dark:hover:bg-slate-700/60 border-2 border-transparent'
                    }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 flex flex-col gap-3">
               <label className="text-xs font-bold text-indigo-500 uppercase tracking-widest">Create New Game</label>
               <select
                value={selectedRounds}
                onChange={(e) => setSelectedRounds(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 text-sm outline-none"
              >
                <option value="3">3 Rounds</option>
                <option value="5">5 Rounds</option>
                <option value="7">7 Rounds</option>
              </select>
              <button
                onClick={handleCreateRoom}
                className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-bold py-2 rounded-xl transition-all shadow-md active:scale-95"
              >
                Create Room
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/50 dark:bg-slate-900/20 border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
               <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Join Existing Game</label>
               <input
                type="text"
                placeholder="Enter Room Code (e.g. A1B2C)"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none uppercase font-mono font-bold"
              />
              <button
                onClick={handleJoinRoom}
                className="w-full bg-slate-700 hover:bg-slate-800 dark:bg-slate-600 dark:hover:bg-slate-500 text-white font-bold py-2 rounded-xl transition-all shadow-md active:scale-95"
              >
                Join Room
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
