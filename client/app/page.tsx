"use client";

import { useEffect, useState } from 'react';
import { socket } from '@/lib/socket';
import PlayerList from '@/components/PlayerList';
import CanvasBoard from '@/components/CanvasBoard';
import ChatBox from '@/components/ChatBox';
import ThemeToggle from '@/components/ThemeToggle';
import { Player, TournamentState, TournamentMatch, TournamentRound } from '@/lib/types';
import TournamentSetup from '@/components/TournamentSetup';
import TournamentBracket from '@/components/TournamentBracket';

const AVATARS = ['😀', '😎', '🤖', '👻', '🐱', '🐸', '🐵', '🦄'];

const THEME_OPTIONS = [
  { value: 'animals', label: 'Animals', emoji: '🐶' },
  { value: 'food', label: 'Food', emoji: '🍕' },
  { value: 'movies', label: 'Movies', emoji: '🎬' },
  { value: 'tech', label: 'Tech', emoji: '💻' },
  { value: 'general', label: 'General', emoji: '🌍' },
];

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
  const [selectedTheme, setSelectedTheme] = useState('general');
  const [roomTheme, setRoomTheme] = useState('general');
  const [finalPlayers, setFinalPlayers] = useState<Player[]>([]);

  // Tournament Stages (Currently Disabled)
  const [gameMode, setGameMode] = useState<'classic' | 'tournament' | null>('classic');
  const [gameOver, setGameOver] = useState(false);
  const [tournamentStep, setTournamentStep] = useState<'entry' | 'setup' | 'bracket'>('entry');
  const [tournamentData, setTournamentData] = useState<TournamentState | null>(null);
  const [myTournamentName, setMyTournamentName] = useState('');

  useEffect(() => {
    const onPlayersUpdate = (updatedPlayers: Player[]) => setPlayers(updatedPlayers);
    const onCurrentDrawer = (drawer: Player | null) => setCurrentDrawer(drawer);
    const onYourWord = (secretWord: string) => { setWord(secretWord); setWordHint(''); };
    const onWordHint = (hint: string) => { setWordHint(hint); setWord(''); };
    const onWordHintUpdate = (hint: string) => { setWordHint(hint); };
    const onTurnStarted = (data: any) => { setRound(data.round); if (data.maxRounds) setMaxRounds(data.maxRounds); };
    const onTimerUpdate = (time: number) => setTimeLeft(time);
    const onGameOver = (players: Player[]) => { setGameOver(true); setFinalPlayers(players); };
    const onRoomCreated = (code: string) => { setRoomCode(code); setInGame(true); };
    const onRoomInfo = (info: { theme: string; rounds: number }) => {
      setRoomTheme(info.theme);
      if (info.rounds) setMaxRounds(info.rounds);
    };
    const onError = (msg: string) => alert(msg);

    socket.on('players_update', onPlayersUpdate);
    socket.on('current_drawer', onCurrentDrawer);
    socket.on('your_word', onYourWord);
    socket.on('word_hint', onWordHint);
    socket.on('word_hint_update', onWordHintUpdate);
    socket.on('turn_started', onTurnStarted);
    socket.on('timer_update', onTimerUpdate);
    socket.on('game_over', onGameOver);
    socket.on('room_created', onRoomCreated);
    socket.on('room_info', onRoomInfo);
    socket.on('error_message', onError);

    // Keep-alive ping every 30s to prevent room garbage collection
    const pingInterval = setInterval(() => {
      if (inGame) socket.emit('ping_active');
    }, 30000);

    return () => {
      socket.off('players_update', onPlayersUpdate);
      socket.off('current_drawer', onCurrentDrawer);
      socket.off('your_word', onYourWord);
      socket.off('word_hint', onWordHint);
      socket.off('word_hint_update', onWordHintUpdate);
      socket.off('turn_started', onTurnStarted);
      socket.off('timer_update', onTimerUpdate);
      socket.off('game_over', onGameOver);
      socket.off('room_created', onRoomCreated);
      socket.off('room_info', onRoomInfo);
      socket.off('error_message', onError);
      clearInterval(pingInterval);
    };
  }, [inGame]);

  const handleCreateRoom = () => {
    if (!username.trim()) return;
    socket.emit('create_room', { username, avatar, rounds: selectedRounds, theme: selectedTheme });
  };

  const handleJoinRoom = () => {
    if (!username.trim() || !roomCodeInput.trim()) return;
    const code = roomCodeInput.toUpperCase();
    setRoomCode(code);
    socket.emit('join_room', { roomCode: code, username, avatar });
    setInGame(true);
  };

  const handleStartTournament = (name: string, pNames: string[]) => {
    // Generate Bracket
    const matches: TournamentMatch[] = [];
    const numMatches = Math.floor(pNames.length / 2);
    for (let i = 0; i < numMatches; i++) {
      matches.push({
        id: `m1-${i}`,
        player1: pNames[i * 2],
        player2: pNames[i * 2 + 1],
        winner: null,
        status: 'waiting'
      });
    }
    // Handle odd number (bye)
    if (pNames.length % 2 !== 0) {
      matches.push({
        id: `m1-bye`,
        player1: pNames[pNames.length - 1],
        player2: '',
        winner: pNames[pNames.length - 1],
        status: 'completed'
      });
    }

    const firstRound: TournamentRound = { roundNumber: 1, matches };
    setTournamentData({
      name,
      players: pNames,
      rounds: [firstRound],
      currentRound: 1,
      winner: null,
      status: 'ongoing'
    });
    setTournamentStep('bracket');
  };

  const handleStartTournamentMatch = (match: TournamentMatch) => {
    if (!tournamentData) return;
    
    // Update match status
    const updatedRounds = tournamentData.rounds.map(r => {
      if (r.roundNumber === tournamentData.currentRound) {
        return {
          ...r,
          matches: r.matches.map(m => m.id === match.id ? { ...m, status: 'ongoing' as const } : m)
        };
      }
      return r;
    });
    setTournamentData({ ...tournamentData, rounds: updatedRounds });

    // Force everyone into a specific "Tournament Room"
    // In this MVP, we use the tournament name as the room code prefix
    const tCode = `T-${tournamentData.name.replace(/\s+/g, '').substring(0, 4)}-${match.id}`;
    setRoomCode(tCode);
    
    // Determine my role
    setMyTournamentName(username); // For simple matching
    
    socket.emit('create_room', { 
      username: username || 'Spectator', 
      avatar, 
      rounds: 1, // Tournament matches are quick 1-round battles
      theme: 'general',
      roomCode: tCode // Special override if server supports it, or we just join
    });
    
    setInGame(true);
  };

  const handleMatchEnd = (winnerName: string) => {
    if (!tournamentData) return;

    const currentRound = tournamentData.rounds.find(r => r.roundNumber === tournamentData.currentRound);
    if (!currentRound) return;

    // Record winner
    const updatedRounds = tournamentData.rounds.map(r => {
      if (r.roundNumber === tournamentData.currentRound) {
        return {
          ...r,
          matches: r.matches.map(m => m.status === 'ongoing' ? { ...m, status: 'completed' as const, winner: winnerName } : m)
        };
      }
      return r;
    });

    // Check if round is finished
    const roundFinished = updatedRounds[tournamentData.currentRound - 1].matches.every(m => m.status === 'completed');
    
    let nextState: Partial<TournamentState> = { rounds: updatedRounds };

    if (roundFinished) {
      const winners = updatedRounds[tournamentData.currentRound - 1].matches.map(m => m.winner!);
      if (winners.length === 1) {
        nextState.status = 'completed';
        nextState.winner = winners[0];
      } else {
        // Generate next round matches
        const nextMatches: TournamentMatch[] = [];
        for (let i = 0; i < winners.length; i += 2) {
          nextMatches.push({
            id: `m${tournamentData.currentRound + 1}-${i}`,
            player1: winners[i],
            player2: winners[i + 1] || '',
            winner: winners[i + 1] ? null : winners[i],
            status: winners[i + 1] ? 'waiting' : 'completed'
          });
        }
        nextState.rounds = [...updatedRounds, { roundNumber: tournamentData.currentRound + 1, matches: nextMatches }];
        nextState.currentRound = tournamentData.currentRound + 1;
      }
    }

    setTournamentData({ ...tournamentData, ...nextState });
    setInGame(false);
    setGameOver(false);
    setTournamentStep('bracket');
  };

  // Determine if I'm a spectator in the current tournament match
  const currentMatch = tournamentData?.rounds.find(r => r.roundNumber === tournamentData.currentRound)?.matches.find(m => m.status === 'ongoing');
  const isSpectator = gameMode === 'tournament' && currentMatch && (username !== currentMatch.player1 && username !== currentMatch.player2);

  const isMyTurn = socket.id === currentDrawer?.id;
  const myPlayer = players.find(p => p.id === socket.id);
  const myPowerUp = myPlayer?.powerUp || null;

  const handleUsePowerUp = (type: string) => {
    socket.emit('use_powerup', { type });
  };

  if (inGame) {
    return (
      <main className="h-screen flex flex-col relative font-nunito bg-background">
        {/* Animated background blobs */}
        <div className="fixed inset-0 -z-10 pointer-events-none">
          <div className="blob absolute top-[-10%] left-[-10%] w-96 h-96 rounded-full bg-indigo-200 dark:bg-indigo-900/40" />
          <div className="blob absolute bottom-[-10%] right-[-5%] w-80 h-80 rounded-full bg-success/20 dark:bg-success/10" style={{ animationDelay: '7s' }} />
          <div className="blob absolute top-[40%] right-[20%] w-64 h-64 rounded-full bg-accent/20 dark:bg-accent/10" style={{ animationDelay: '14s' }} />
        </div>

        {/* Top Bar */}
        <header className="duo-card w-[calc(100%-2rem)] mx-4 mt-3 shrink-0 px-4 py-2 flex justify-between items-center !rounded-2xl border-b-4 border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
             <div className="w-8 h-8 bg-success rounded-lg flex items-center justify-center shadow-md transform -rotate-3 hover:rotate-0 transition-transform">
               <span className="text-white text-lg font-black">D</span>
             </div>
             <h1 className="text-lg font-black text-slate-800 dark:text-white tracking-tight">
               DoodleDash!
             </h1>
          </div>
          
          <div className="flex items-center gap-4">
            <span className="hidden md:flex items-center gap-2 px-3 py-1 bg-slate-100 dark:bg-slate-700/50 rounded-full text-xs font-bold text-slate-500 uppercase tracking-wider">
              Room: <span className="text-primary dark:text-indigo-400">{roomCode}</span>
            </span>
            <span className="hidden md:flex items-center gap-2 px-3 py-1 bg-emerald-50 dark:bg-emerald-900/30 rounded-full text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider border border-emerald-200 dark:border-emerald-800">
              {THEME_OPTIONS.find(t => t.value === roomTheme)?.emoji || '🌍'} {roomTheme}
            </span>
            <ThemeToggle />
            <button
              onClick={() => { setInGame(false); socket.emit('leave_game'); }}
              className="duo-btn bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 !px-4 !py-1.5 !text-sm hover:bg-red-50 hover:text-red-500 transition-colors border-2 border-slate-200/50 dark:border-slate-600/50"
            >
              Leave
            </button>
          </div>
        </header>

        {/* Main 3-column layout */}
        <div className="flex flex-1 gap-3 px-4 py-3 min-h-0 w-full">
          <div className="w-56 shrink-0">
            <PlayerList players={players} currentDrawerId={currentDrawer?.id} />
          </div>
          <div className="flex-1 flex flex-col min-w-0">
            <CanvasBoard
              currentDrawer={currentDrawer}
              word={isMyTurn ? word : ''}
              wordHint={!isMyTurn ? wordHint : ''}
              timeLeft={timeLeft}
              round={round}
              maxRounds={maxRounds}
              theme={roomTheme}
              isSpectator={isSpectator}
            />
          </div>
          <div className="w-72 max-w-72 shrink-0">
            <ChatBox isDrawer={isMyTurn} username={username} powerUp={myPowerUp} onUsePowerUp={handleUsePowerUp} isSpectator={isSpectator} />
          </div>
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
                onClick={() => { 
                  if (gameMode === 'tournament' && finalPlayers.length > 0) {
                    handleMatchEnd(finalPlayers[0].username);
                  } else {
                    setGameOver(false); 
                    socket.emit('reset_game'); 
                  }
                }}
                className="duo-btn duo-btn-primary w-full !py-4 text-xl tracking-tight"
              >
                {gameMode === 'tournament' ? 'Back to Bracket' : 'Play Again!'}
              </button>
            </div>
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="h-screen flex items-center justify-center relative overflow-hidden font-nunito bg-background">
      {/* Background blobs */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="blob absolute top-[10%] left-[15%] w-80 h-80 rounded-full bg-indigo-100 dark:bg-indigo-900/30" />
        <div className="blob absolute bottom-[10%] right-[10%] w-72 h-72 rounded-full bg-success/10 dark:bg-success/5" style={{ animationDelay: '7s' }} />
        <div className="blob absolute top-[50%] left-[60%] w-64 h-64 rounded-full bg-accent/10 dark:bg-accent/5" style={{ animationDelay: '14s' }} />
      </div>

      {tournamentStep === 'setup' && (
        <TournamentSetup 
          onStart={handleStartTournament} 
          onBack={() => setTournamentStep('entry')} 
        />
      )}

      {tournamentStep === 'bracket' && tournamentData && (
        <TournamentBracket 
          data={tournamentData} 
          onStartMatch={handleStartTournamentMatch}
          onReset={() => { setTournamentStep('entry'); setTournamentData(null); }}
        />
      )}

      {tournamentStep === 'entry' && (
        <div className="w-[380px] bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-xl z-10 flex flex-col gap-4 border-b-8 border-slate-200 dark:border-slate-900">
          <div className="flex flex-col items-center">
            <div className="w-16 h-16 bg-success rounded-3xl flex items-center justify-center shadow-xl mb-3 transform -rotate-6 animate-bounce-subtle">
              <span className="text-white text-3xl font-black">D</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">
              DoodleDash!
            </h1>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs mt-1">The ultimate drawing party</p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Your Name</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Wait... what's your name?"
                className="w-full px-5 py-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:border-success outline-none font-bold text-lg transition-all dark:text-white"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-400 uppercase tracking-widest ml-1 text-center block">Pick Your Buddy</label>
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
                <span className="text-sm text-slate-400 uppercase tracking-widest">Host a game</span>
                <div className="flex gap-3">
                  <select
                    value={selectedTheme}
                    onChange={(e) => setSelectedTheme(e.target.value)}
                    className="bg-transparent text-primary font-black text-sm outline-none cursor-pointer"
                  >
                    {THEME_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>{t.emoji} {t.label.toUpperCase()}</option>
                    ))}
                  </select>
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
              </div>
              <button onClick={handleCreateRoom} className="duo-btn duo-btn-secondary w-full">Create Room</button>
            </div>

            <div className="duo-card !bg-white dark:!bg-slate-800 !p-4 !rounded-2xl border-2 border-slate-100 dark:border-slate-700/50 flex flex-col gap-3">
              <span className="text-sm text-slate-400 uppercase tracking-widest px-1">Join friends</span>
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
      )}
    </main>
  );
}
