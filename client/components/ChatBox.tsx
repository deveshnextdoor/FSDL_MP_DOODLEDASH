import { useState, useEffect, useRef } from 'react';
import { socket } from '@/lib/socket';
import { ChatMessage, Player } from '@/lib/types';

const POWERUP_INFO: Record<string, { emoji: string; name: string; desc: string }> = {
  reveal: { emoji: '💡', name: 'Reveal', desc: 'Reveals one letter' },
  clear: { emoji: '🧽', name: 'Clear', desc: 'Clears the canvas' },
  double: { emoji: '⚡', name: 'Double', desc: '2x points on next guess' },
  time: { emoji: '⏱', name: 'Time', desc: 'Adds 10 seconds' },
};

interface ChatBoxProps {
  isDrawer: boolean;
  username: string;
  powerUp: string | null;
  onUsePowerUp: (type: string) => void;
  isSpectator?: boolean;
}

export default function ChatBox({ isDrawer, username, powerUp, onUsePowerUp, isSpectator = false }: ChatBoxProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const onReceiveMessage = (msg: { username: string, text: string, senderId: string }) => {
      setMessages(prev => [...prev, {
        type: 'chat',
        username: msg.username,
        text: msg.text,
        senderId: msg.senderId
      }]);
    };

    const onCorrectGuess = ({ username: guesser, word }: { username: string, word: string }) => {
      setMessages(prev => [...prev, {
        type: 'correct',
        text: `🎉 ${guesser} guessed the word: "${word}"!`
      }]);
    };

    const onTurnStarted = () => {
      setMessages(prev => [...prev, {
        type: 'system',
        text: 'New round started!'
      }]);
    };

    const onPowerupUsed = ({ type, by }: { type: string; by: string }) => {
      let label: string;
      if (type === 'double_applied') {
        label = `⚡ ${by} scored 2x points!`;
      } else {
        const info = POWERUP_INFO[type];
        label = info ? `${info.emoji} ${by} used ${info.name}!` : `⚡ ${by} used a power-up!`;
      }
      setMessages(prev => [...prev, {
        type: 'powerup',
        text: label
      }]);
    };

    socket.on('receive_message', onReceiveMessage);
    socket.on('correct_guess', onCorrectGuess);
    socket.on('turn_started', onTurnStarted);
    socket.on('powerup_used', onPowerupUsed);

    return () => {
      socket.off('receive_message', onReceiveMessage);
      socket.off('correct_guess', onCorrectGuess);
      socket.off('turn_started', onTurnStarted);
      socket.off('powerup_used', onPowerupUsed);
    };
  }, []);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isDrawer || isSpectator) return;
    socket.emit('send_message', { text: trimmed, username });
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const activePowerUp = powerUp ? POWERUP_INFO[powerUp] : null;

  return (
    <div className="duo-card w-full h-full flex flex-col font-nunito bg-white dark:bg-slate-800 border-b-4 border-slate-200 dark:border-slate-900">
      {/* Header */}
      <div className="bg-slate-50 dark:bg-slate-900/40 border-b-2 border-slate-100 dark:border-slate-800 p-4 shrink-0 flex justify-center items-center">
        <h2 className="text-sm font-black text-slate-500 uppercase tracking-widest">
          {isSpectator ? 'WATCHING MATCH' : (isDrawer ? '🎨 DRAWING MODE' : '💬 GUESS THE WORD')}
        </h2>
      </div>

      {/* Power-Up Panel */}
      {activePowerUp && (
        <div className="px-4 pt-4 pb-2 shrink-0 animate-fade-in">
          {isDrawer ? (
            /* Disabled state for drawer */
            <div className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700/60 bg-slate-50 dark:bg-slate-900/30 opacity-50 grayscale cursor-not-allowed">
              <div className="w-14 h-14 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 flex items-center justify-center text-3xl shrink-0">
                {activePowerUp.emoji}
              </div>
              <div className="flex flex-col items-start flex-1 min-w-0">
                <span className="text-sm font-black text-slate-500 uppercase tracking-widest leading-none">
                  {activePowerUp.name}
                </span>
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-1">
                  ⚠️ Disabled while drawing
                </span>
              </div>
            </div>
          ) : (
            /* Active state for guessers */
            <button
              onClick={() => onUsePowerUp(powerUp!)}
              className="w-full flex items-center gap-4 p-4 rounded-2xl border-2 border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-all group active:scale-95 shadow-sm hover:shadow-md"
            >
              <div className="w-14 h-14 rounded-xl bg-white dark:bg-slate-800 border-2 border-indigo-200 dark:border-indigo-700 flex items-center justify-center text-3xl shrink-0 shadow-inner group-hover:scale-110 transition-transform">
                {activePowerUp.emoji}
              </div>
              <div className="flex flex-col items-start flex-1 min-w-0">
                <span className="text-sm font-black text-primary dark:text-indigo-400 uppercase tracking-widest leading-none">
                  {activePowerUp.name}
                </span>
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-1">
                  {activePowerUp.desc}
                </span>
              </div>
              <div className="text-xs font-black text-white bg-primary rounded-lg px-3 py-1.5 uppercase tracking-wider shrink-0 shadow-[0_2px_0_0_#4338ca] group-hover:shadow-[0_1px_0_0_#4338ca] group-hover:translate-y-[1px] transition-all">
                Use
              </div>
            </button>
          )}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full opacity-30 select-none grayscale">
             <div className="text-4xl mb-2">🎈</div>
             <p className="text-xs font-black uppercase tracking-widest text-slate-400">Be the first to chat!</p>
          </div>
        )}

        {messages.map((msg, i) => {
          if (msg.type === 'system') {
            return (
              <div key={i} className="text-xs text-center text-slate-400 dark:text-slate-500 font-extrabold uppercase tracking-[0.2em] my-2">
                ─── {msg.text} ───
              </div>
            );
          }

          if (msg.type === 'correct') {
            return (
              <div key={i} className="bg-success/10 dark:bg-success/5 rounded-2xl p-4 shadow-sm border-2 border-success/30 w-full text-center my-2 animate-bounce-subtle">
                <span className="font-black text-success text-sm tracking-tight uppercase leading-none">{msg.text}</span>
              </div>
            );
          }

          if (msg.type === 'powerup') {
            return (
              <div key={i} className="bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl px-4 py-3 border-2 border-indigo-200/60 dark:border-indigo-800/40 w-full text-center my-1 animate-fade-in">
                <span className="font-black text-primary dark:text-indigo-400 text-sm tracking-tight uppercase leading-none">{msg.text}</span>
              </div>
            );
          }

          const isOwn = msg.senderId === socket.id;
          return (
            <div
              key={i}
              className={`flex flex-col max-w-[80%] gap-1 animate-fade-in ${isOwn ? 'self-end items-end' : 'self-start items-start'}`}
            >
              <span className={`text-xs font-black uppercase tracking-tighter ${isOwn ? 'text-primary' : 'text-slate-400'}`}>
                {isOwn ? 'You' : msg.username}
              </span>
              <div
                className={`rounded-2xl px-5 py-3 border-2 text-base font-bold shadow-sm break-words ${
                  isOwn
                    ? 'bg-primary/10 border-primary/30 text-primary dark:bg-primary/20 self-end rounded-tr-none'
                    : 'bg-white dark:bg-slate-700/50 border-slate-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 self-start rounded-tl-none'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border-t-2 border-slate-100 dark:border-slate-800 shrink-0">
        {isSpectator ? (
          <div className="w-full px-4 py-3 rounded-2xl border-2 border-dashed border-indigo-200 dark:border-indigo-800/40 bg-indigo-50/50 dark:bg-indigo-900/20 text-indigo-500 dark:text-indigo-400 font-black text-center text-sm uppercase tracking-widest">
            Watching only (No guessing)
          </div>
        ) : isDrawer ? (
          <div className="w-full px-4 py-3 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 font-black text-center text-sm uppercase tracking-widest">
            Chat disabled while drawing
          </div>
        ) : (
          <div className="flex items-center gap-2 w-full">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="YOUR GUESS..."
              className="flex-1 min-w-0 px-5 py-3 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white font-bold focus:outline-none focus:border-primary transition-all text-base focus:shadow-md uppercase placeholder:text-slate-300 dark:placeholder:text-slate-600"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="duo-btn duo-btn-primary !px-5 !py-3 !rounded-2xl disabled:opacity-40 disabled:grayscale disabled:shadow-none"
            >
              <span className="text-base font-black">GO!</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
