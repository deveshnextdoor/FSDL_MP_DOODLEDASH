import { Player } from '@/app/page';
import { socket } from '@/lib/socket';

interface PlayerListProps {
  players: Player[];
  currentDrawerId?: string;
}

export default function PlayerList({ players, currentDrawerId }: PlayerListProps) {
  return (
    <div className="glass w-full h-full rounded-2xl shadow-lg flex flex-col overflow-hidden">
      <div className="bg-white/40 dark:bg-slate-800/40 border-b border-slate-200/50 dark:border-slate-700/30 p-4 shrink-0 flex justify-center items-center">
        <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Players</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {players.map((player) => {
          const isDrawing = player.id === currentDrawerId;
          const isYou = player.id === socket?.id;
          const displayName = isYou ? `${player.username} (You)` : player.username;

          return (
            <div
              key={player.id}
              className={`p-3 rounded-2xl flex items-center justify-between border transition-all duration-200 hover:scale-[1.02] glow-hover cursor-default ${
                isDrawing
                  ? 'bg-amber-50/80 dark:bg-amber-900/20 border-amber-300/60 dark:border-amber-600/40 shadow-sm'
                  : 'bg-white/50 dark:bg-slate-800/50 border-slate-200/50 dark:border-slate-700/30'
              }`}
            >
              {/* Left: Avatar + Name */}
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-2xl shadow-inner ${
                  isDrawing ? 'bg-indigo-100/80 dark:bg-indigo-900/40 border border-indigo-200/50 dark:border-indigo-700/30' : 'bg-white/60 dark:bg-slate-700/40 border border-slate-200/50 dark:border-slate-600/30'
                }`}>
                  {player.avatar}
                </div>

                <div className="flex flex-col">
                  <span className="font-medium text-sm text-slate-800 dark:text-slate-200 tracking-tight leading-tight w-20 overflow-hidden text-ellipsis whitespace-nowrap">
                    {displayName}
                  </span>
                  {isDrawing && (
                    <span className="text-[10px] uppercase font-bold text-amber-500 dark:text-amber-400 tracking-wider">
                      Drawing...
                    </span>
                  )}
                </div>
              </div>

              {/* Right: Score */}
              <div className="flex flex-col items-end justify-center shrink-0">
                <span className="text-lg font-bold text-slate-700 dark:text-slate-200 leading-none">
                  {player.score}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold uppercase mt-0.5">
                  PTS
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
