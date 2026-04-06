import { Player } from '@/app/page';
import { socket } from '@/lib/socket';

interface PlayerListProps {
  players: Player[];
  currentDrawerId?: string;
}

export default function PlayerList({ players, currentDrawerId }: PlayerListProps) {
  return (
    <div className="duo-card w-full h-full flex flex-col overflow-hidden bg-white dark:bg-slate-800 border-b-4 border-slate-200 dark:border-slate-900">
      <div className="bg-slate-50 dark:bg-slate-900/40 border-b-2 border-slate-100 dark:border-slate-800 p-4 shrink-0 flex justify-center items-center">
        <h2 className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Scoreboard</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {players.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-300 dark:text-slate-600 font-bold uppercase tracking-widest text-xs p-8 text-center animate-pulse">
            Waiting for players...
          </div>
        ) : (
          players.map((player) => {
            const isDrawing = player.id === currentDrawerId;
            const isYou = player.id === socket?.id;
            const displayName = isYou ? `${player.username} (You)` : player.username;

            return (
              <div
                key={player.id}
                className={`p-3 rounded-2xl flex items-center justify-between border-2 transition-all duration-200 cursor-default ${
                  isDrawing
                    ? 'bg-yellow-50 dark:bg-yellow-400/10 border-yellow-400 shadow-[0_0_20px_rgba(250,204,21,0.2)] scale-[1.03]'
                    : 'bg-white dark:bg-slate-800/40 border-slate-100 dark:border-slate-700/50'
                }`}
              >
                {/* Left: Avatar + Name */}
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-3xl shadow-md border-b-4 border-slate-200/50 dark:border-slate-900/50 ${
                    isDrawing ? 'bg-yellow-400' : 'bg-slate-100 dark:bg-slate-700'
                  }`}>
                    {player.avatar}
                  </div>

                  <div className="flex flex-col">
                    <span className={`font-black text-sm tracking-tight leading-tight w-24 overflow-hidden text-ellipsis whitespace-nowrap ${isDrawing ? 'text-yellow-700 dark:text-yellow-400' : 'text-slate-700 dark:text-slate-200'}`}>
                      {displayName}
                    </span>
                    {isDrawing && (
                      <span className="text-[10px] uppercase font-black text-yellow-600 dark:text-yellow-500 tracking-tighter animate-bounce-subtle">
                         DRAWING! 🎨
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: Score */}
                <div className="flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900/60 rounded-xl px-2 py-1 min-w-[45px] border-b-2 border-slate-100 dark:border-slate-800">
                  <span className="text-lg font-black text-primary dark:text-indigo-400 leading-none">
                    {player.score}
                  </span>
                  <span className="text-[8px] text-slate-400 dark:text-slate-500 font-black uppercase mt-0.5">
                    PTS
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
