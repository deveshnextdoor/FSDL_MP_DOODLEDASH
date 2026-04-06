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
    const onPlayersUpdate = (updatedPlayers: Player[]) => setPlayers(updatedPlayers);
    const onCurrentDrawer = (drawer: Player | null) => setCurrentDrawer(drawer);
    const onYourWord = (secretWord: string) => { setWord(secretWord); setWordHint(''); };
    const onWordHint = (hint: string) => { setWordHint(hint); setWord(''); };
    const onTurnStarted = (data: any) => { setRound(data.round); if (data.maxRounds) setMaxRounds(data.maxRounds); };
    const onTimerUpdate = (time: number) => setTimeLeft(time);
    const onGameOver = (players: Player[]) => { setGameOver(true); setFinalPlayers(players); };
    const onRoomCreated = (code: string) => { setRoomCode(code); setInGame(true); };
    const onError = (msg: string) => alert(msg);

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
    if (!username.trim()) return;
    socket.emit('create_room', { username, avatar, rounds: selectedRounds });
  };

  const handleJoinRoom = () => {
    if (!username.trim() || !roomCodeInput.trim()) return;
    setRoomCode(roomCodeInput.toUpperCase());
    socket.emit('join_room', { roomCode: roomCodeInput, username, avatar });
    setInGame(true);
  };

  const isMyTurn = socket.id === currentDrawer?.id;

  if (inGame) {
    return (
      <main className="min-h-screen flex flex-col p-4 relative overflow-hidden font-nunito bg-background">
        {/* Animated background blobs */}
        <div className="fixed inset-0 -z-10 pointer-events-none">
          <div className="blob absolute top-[-10%] left-[-10%] w-96 h-96 rounded-full bg-indigo-200 dark:bg-indigo-900/40" />
          <div className="blob absolute bottom-[-10%] right-[-5%] w-80 h-80 rounded-full bg-success/20 dark:bg-success/10" style={{ animationDelay: '7s' }} />
          <div className="blob absolute top-[40%] right-[20%] w-64 h-64 rounded-full bg-accent/20 dark:bg-accent/10" style={{ animationDelay: '14s' }} />
        </div>

        {/* Top Bar */}
        <header className="duo-card w-full p-4 flex justify-between items-center mb-6 !rounded-3xl border-b-4 border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 bg-success rounded-xl flex items-center justify-center shadow-lg transform -rotate-3 hover:rotate-0 transition-transform">
               <span className="text-white text-2xl font-black">D</span>
             </div>
             <h1 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
               DoodleDash!
             </h1>
          </div>
          
          <div className="flex items-center gap-4">
            <span className="hidden md:flex items-center gap-2 px-4 py-1.5 bg-slate-100 dark:bg-slate-700/50 rounded-full text-sm font-bold text-slate-500 uppercase tracking-wider">
              Room: <span className="text-primary dark:text-indigo-400">{roomCode}</span>
            </span>
            <ThemeToggle />
            <button
              onClick={() => { setInGame(false); socket.emit('leave_game'); }}
              className="duo-btn bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 !px-4 !py-1.5 !rounded-full hover:bg-red-50 hover:text-red-500 transition-colors border-2 border-slate-200/50 dark:border-slate-600/50"
            >
              Leave
            </button>
          </div>
        </header>

        {/* Main 3-column layout */}
        <div className="flex-1 w-full grid grid-cols-1 lg:grid-cols-[280px_1fr_320px] gap-6 items-stretch h-auto lg:h-[calc(100vh-140px)] min-h-[600px]">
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
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4 animate-fade-in">
            <div className="duo-card max-w-xl w-full p-8 flex flex-col items-center text-center !bg-white dark:!bg-slate-800 border-b-8 border-slate-200 dark:border-slate-900">
              <div className="w-24 h-24 bg-yellow-400 rounded-full flex items-center justify-center text-5xl mb-4 shadow-xl animate-bounce-subtle">🏆</div>
              <h2 className="text-4xl font-black text-slate-800 dark:text-white mb-2 uppercase tracking-tighter">
                Awesome Job!
              </h2>
              <p className="text-slate-500 font-bold mb-8 uppercase tracking-widest text-sm">Final Leaderboard</p>
              
              <div className="w-full flex flex-col gap-3 mb-8">
                {finalPlayers.map((p, index) => (
                  <div key={p.id} className={`flex items-center justify-between p-4 rounded-2xl border-2 ${
                    index === 0 
                      ? 'bg-yellow-50 border-yellow-400 dark:bg-yellow-400/10' 
                      : 'bg-slate-50 border-slate-200 dark:bg-slate-700/50 dark:border-slate-700'
                  } transition-transform hover:scale-[1.02]`}>
                    <div className="flex items-center gap-4">
                      <span className={`text-xl font-black w-6 ${index === 0 ? 'text-yellow-600' : 'text-slate-400'}`}>{index + 1}</span>
                      <span className="text-3xl">{p.avatar}</span>
                      <span className="text-lg font-black text-slate-700 dark:text-slate-200">{p.username}</span>
                    </div>
                    <span className="text-xl font-black text-primary">{p.score} <span className="text-xs uppercase opacity-60">pts</span></span>
                  </div>
                ))}
              </div>

              <button
                onClick={() => { setGameOver(false); socket.emit('reset_game'); }}
                className="duo-btn duo-btn-primary w-full !py-4 text-xl tracking-tight"
              >
                Play Again!
              </button>
            </div>
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden font-nunito bg-background">
      {/* Background blobs */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="blob absolute top-[10%] left-[15%] w-80 h-80 rounded-full bg-indigo-100 dark:bg-indigo-900/30" />
        <div className="blob absolute bottom-[10%] right-[10%] w-72 h-72 rounded-full bg-success/10 dark:bg-success/5" style={{ animationDelay: '7s' }} />
        <div className="blob absolute top-[50%] left-[60%] w-64 h-64 rounded-full bg-accent/10 dark:bg-accent/5" style={{ animationDelay: '14s' }} />
      </div>

      <div className="duo-card max-w-md w-full p-8 !bg-white dark:!bg-slate-800 border-b-8 border-slate-200 dark:border-slate-900">
        <div className="flex flex-col items-center mb-8">
           <div className="w-20 h-20 bg-success rounded-3xl flex items-center justify-center shadow-2xl mb-4 transform -rotate-6 animate-bounce-subtle">
             <span className="text-white text-5xl font-black">D</span>
           </div>
           <h1 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">
             DoodleDash!
           </h1>
           <p className="text-slate-400 font-bold uppercase tracking-widest text-xs mt-2">The ultimate drawing party</p>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Your Name</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="CoolDoodler42"
              className="w-full px-5 py-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:border-success outline-none font-bold text-lg transition-all dark:text-white"
            />
          </div>

          <div className="space-y-3">
            <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1 text-center block">Pick Your Buddy</label>
            <div className="grid grid-cols-4 gap-3 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border-2 border-slate-200 dark:border-slate-700">
              {AVATARS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => setAvatar(emoji)}
                  className={`text-3xl w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${avatar === emoji
                    ? 'bg-white dark:bg-slate-800 border-4 border-success shadow-lg scale-110'
                    : 'hover:scale-110 hover:bg-white/40 dark:hover:bg-slate-700/40'
                    }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Create/Join Tabs */}
          <div className="space-y-4 pt-2">
            <div className="duo-card !bg-indigo-50 dark:!bg-indigo-950/20 !p-4 !rounded-2xl border-2 border-indigo-100 dark:border-indigo-900/30 flex flex-col gap-3">
               <div className="flex justify-between items-center px-1">
                 <span className="text-xs font-black text-primary uppercase tracking-widest">Host a game</span>
                 <select
                  value={selectedRounds}
                  onChange={(e) => setSelectedRounds(Number(e.target.value))}
                  className="bg-transparent text-primary font-black text-sm outline-none cursor-pointer"
                >
                  <option value="3">3 ROUNDS</option>
                  <option value="5">5 ROUNDS</option>
                  <option value="7">7 ROUNDS</option>
                </select>
               </div>
              <button onClick={handleCreateRoom} className="duo-btn duo-btn-secondary w-full">Create Room</button>
            </div>

            <div className="duo-card !bg-white dark:!bg-slate-800 !p-4 !rounded-2xl border-2 border-slate-100 dark:border-slate-700/50 flex flex-col gap-3">
              <span className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Join friends</span>
               <div className="flex gap-2">
                 <input
                  type="text"
                  placeholder="CODE"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  className="flex-1 px-4 py-2 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none font-bold uppercase"
                />
                <button onClick={handleJoinRoom} className="duo-btn duo-btn-outline !py-2.5">Join</button>
               </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
