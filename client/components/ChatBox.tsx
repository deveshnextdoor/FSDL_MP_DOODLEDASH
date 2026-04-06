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
    <div className="glass w-full h-full rounded-2xl shadow-lg flex flex-col">
      {/* Header */}
      <div className="bg-white/40 dark:bg-slate-800/40 border-b border-slate-200/50 dark:border-slate-700/30 p-4 shrink-0 flex justify-center items-center">
        <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 tracking-widest uppercase">
          {isDrawer ? '🎨 You are Drawing' : '💬 Guess the Word'}
        </h2>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {messages.length === 0 && (
          <div className="text-xs text-center text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider my-4">
            {isDrawer ? 'Chat is disabled while drawing.' : 'Type your guess below!'}
          </div>
        )}

        {messages.map((msg, i) => {
          if (msg.type === 'system') {
            return (
              <div key={i} className="text-xs text-center text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider my-2">
                {msg.text}
              </div>
            );
          }

          if (msg.type === 'correct') {
            return (
              <div key={i} className="bg-emerald-100/80 dark:bg-emerald-900/30 rounded-2xl p-4 shadow-sm border border-emerald-300/60 dark:border-emerald-600/40 w-full text-center my-2">
                <span className="font-bold text-emerald-700 dark:text-emerald-400 text-sm tracking-wide">{msg.text}</span>
              </div>
            );
          }

          const isOwn = msg.senderId === socket.id;
          return (
            <div
              key={i}
              className={`rounded-2xl p-3 px-4 w-max max-w-[85%] shadow-sm border break-words ${
                isOwn
                  ? 'bg-indigo-100/80 dark:bg-indigo-900/30 border-indigo-200/60 dark:border-indigo-700/40 self-end'
                  : 'bg-white/70 dark:bg-slate-800/50 border-slate-200/50 dark:border-slate-700/30 self-start'
              }`}
            >
              <span className={`font-bold text-xs block mb-0.5 ${
                isOwn ? 'text-indigo-600 dark:text-indigo-400 text-right' : 'text-slate-600 dark:text-slate-400'
              }`}>
                {isOwn ? 'You' : msg.username}
              </span>
              <span className={`text-sm ${
                isOwn ? 'text-indigo-900 dark:text-indigo-200 block text-right' : 'text-slate-700 dark:text-slate-300'
              }`}>
                {msg.text}
              </span>
            </div>
          );
        })}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 bg-white/30 dark:bg-slate-800/30 border-t border-slate-200/50 dark:border-slate-700/30 shrink-0">
        {isDrawer ? (
          <div className="w-full px-4 py-2.5 rounded-xl border border-slate-200/50 dark:border-slate-700/30 bg-slate-50/60 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 font-medium text-center text-sm">
            🎨 You are the drawer — chat is disabled
          </div>
        ) : (
          <div className="flex items-center gap-2 w-full">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your guess..."
              className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-slate-200/60 dark:border-slate-600/40 bg-white/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:border-indigo-400 dark:focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-900/50 transition-all text-sm placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 active:bg-indigo-700 text-white font-bold uppercase text-xs tracking-wider transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed shrink-0 whitespace-nowrap"
            >
              Send
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
