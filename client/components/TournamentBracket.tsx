import { TournamentState, TournamentMatch } from '@/lib/types';

interface TournamentBracketProps {
  data: TournamentState;
  onStartMatch: (match: TournamentMatch) => void;
  onReset: () => void;
}

export default function TournamentBracket({ data, onStartMatch, onReset }: TournamentBracketProps) {
  const currentRound = data.rounds.find(r => r.roundNumber === data.currentRound);
  const isFinished = data.status === 'completed';

  return (
    <div className="w-full max-w-4xl bg-white dark:bg-slate-800 rounded-3xl p-8 shadow-xl flex flex-col gap-8 border-b-8 border-slate-200 dark:border-slate-900 animate-fade-in mx-auto">
      <div className="flex justify-between items-center border-b-2 border-slate-100 dark:border-slate-700 pb-6">
        <div className="flex flex-col">
          <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight uppercase">
            {data.name}
          </h1>
          <p className="text-slate-400 font-bold uppercase tracking-widest text-xs mt-1">
            {isFinished ? 'Tournament Completed' : `Round ${data.currentRound} of ${data.rounds.length}`}
          </p>
        </div>
        <button 
          onClick={onReset}
          className="duo-btn duo-btn-outline !py-2 !px-4 text-xs"
        >
          Quit Tournament
        </button>
      </div>

      {isFinished ? (
        <div className="flex flex-col items-center py-10 animate-bounce-subtle">
          <div className="text-8xl mb-4">👑</div>
          <h2 className="text-4xl font-black text-slate-800 dark:text-white mb-2 uppercase tracking-tighter">
            Champion!
          </h2>
          <div className="px-10 py-4 bg-yellow-400 rounded-2xl shadow-xl transform -rotate-2">
            <span className="text-white text-3xl font-black italic">{data.winner}</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {currentRound?.matches.map((match, i) => {
            const isSelectable = match.status === 'waiting' && 
              currentRound.matches.every((m, idx) => idx >= i || m.status === 'completed');

            return (
              <div 
                key={match.id}
                className={`duo-card !p-5 border-2 transition-all ${
                  match.status === 'completed' 
                    ? 'bg-slate-50 dark:bg-slate-900/30 border-slate-200 dark:border-slate-700 opacity-60'
                    : match.status === 'ongoing'
                    ? 'bg-indigo-50 dark:bg-indigo-900/20 border-primary ring-2 ring-primary/20'
                    : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700'
                }`}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Match #{i + 1}</span>
                    {match.status === 'completed' && (
                      <span className="text-[10px] font-black uppercase bg-success text-white px-2 py-0.5 rounded-full">Finished</span>
                    )}
                    {match.status === 'ongoing' && (
                      <span className="text-[10px] font-black uppercase bg-primary text-white px-2 py-0.5 rounded-full animate-pulse">Live</span>
                    )}
                  </div>

                  <div className="flex items-center justify-center gap-4 py-2">
                    <div className={`flex-1 text-right font-black text-lg ${match.winner === match.player1 ? 'text-success' : 'text-slate-700 dark:text-slate-200'}`}>
                      {match.player1}
                    </div>
                    <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-[10px] font-black text-slate-400">VS</div>
                    <div className={`flex-1 text-left font-black text-lg ${match.winner === match.player2 ? 'text-success' : 'text-slate-700 dark:text-slate-200'}`}>
                      {match.player2 || '?'}
                    </div>
                  </div>

                  {match.status === 'waiting' && isSelectable && (
                    <button 
                      onClick={() => onStartMatch(match)}
                      className="duo-btn duo-btn-primary !py-2.5 text-sm uppercase tracking-wider"
                    >
                      Play Match
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!isFinished && (
        <div className="mt-8 p-6 bg-slate-50 dark:bg-slate-900/40 rounded-3xl border-2 border-slate-100 dark:border-slate-800">
           <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Tournament Logic</h3>
           <ul className="text-sm font-bold text-slate-500 dark:text-slate-400 space-y-2">
             <li>• 1v1 Elimination: Winners advance 🚀</li>
             <li>• Participants not playing can spectate 🍿</li>
             <li>• Final round decides the champion 🏆</li>
           </ul>
        </div>
      )}
    </div>
  );
}
