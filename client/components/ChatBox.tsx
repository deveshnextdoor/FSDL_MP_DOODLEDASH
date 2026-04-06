import { useState, useEffect, useRef } from 'react';
import { socket } from '@/lib/socket';

export type ChatMessage = {
  type: 'chat' | 'system' | 'correct';
  username?: string;
  text: string;
  senderId?: string;
};

interface ChatBoxProps {
  isDrawer: boolean;
  username: string;
}

export default function ChatBox({ isDrawer, username }: ChatBoxProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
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

    socket.on('receive_message', onReceiveMessage);
    socket.on('correct_guess', onCorrectGuess);
    socket.on('turn_started', onTurnStarted);

    return () => {
      socket.off('receive_message', onReceiveMessage);
      socket.off('correct_guess', onCorrectGuess);
      socket.off('turn_started', onTurnStarted);
    };
  }, []);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isDrawer) return;
    socket.emit('send_message', { text: trimmed, username });
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="duo-card w-full h-full flex flex-col font-nunito bg-white dark:bg-slate-800 border-b-4 border-slate-200 dark:border-slate-900">
      {/* Header */}
      <div className="bg-slate-50 dark:bg-slate-900/40 border-b-2 border-slate-100 dark:border-slate-800 p-4 shrink-0 flex justify-center items-center">
        <h2 className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
          {isDrawer ? '🎨 DRAWING MODE' : '💬 GUESS THE WORD'}
        </h2>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full opacity-30 select-none grayscale">
             <div className="text-4xl mb-2">🎈</div>
             <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Be the first to chat!</p>
          </div>
        )}

        {messages.map((msg, i) => {
          if (msg.type === 'system') {
            return (
              <div key={i} className="text-[10px] text-center text-slate-300 dark:text-slate-600 font-black uppercase tracking-[0.2em] my-1">
                ─── {msg.text} ───
              </div>
            );
          }

          if (msg.type === 'correct') {
            return (
              <div key={i} className="bg-success/10 dark:bg-success/5 rounded-2xl p-4 shadow-sm border-2 border-success/30 w-full text-center my-2 animate-bounce-subtle">
                <span className="font-black text-success text-xs tracking-tight uppercase leading-none">{msg.text}</span>
              </div>
            );
          }

          const isOwn = msg.senderId === socket.id;
          return (
            <div
              key={i}
              className={`flex flex-col max-w-[80%] gap-1 animate-fade-in ${isOwn ? 'self-end items-end' : 'self-start items-start'}`}
            >
              <span className={`text-[10px] font-black uppercase tracking-tighter ${isOwn ? 'text-primary' : 'text-slate-400'}`}>
                {isOwn ? 'You' : msg.username}
              </span>
              <div
                className={`rounded-2xl px-4 py-2 border-2 text-sm font-bold shadow-sm break-words ${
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

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border-t-2 border-slate-100 dark:border-slate-800 shrink-0">
        {isDrawer ? (
          <div className="w-full px-4 py-3 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 font-black text-center text-[10px] uppercase tracking-widest">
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
              className="flex-1 min-w-0 px-4 py-3 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white font-black focus:outline-none focus:border-primary transition-all text-sm uppercase placeholder:text-slate-300 dark:placeholder:text-slate-600"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="duo-btn duo-btn-primary !px-5 !py-3 !rounded-2xl disabled:opacity-40 disabled:grayscale disabled:shadow-none"
            >
              <span className="text-sm">GO!</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
