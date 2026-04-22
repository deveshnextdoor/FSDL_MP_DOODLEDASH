import { useState } from 'react';

interface TournamentSetupProps {
  onStart: (name: string, players: string[]) => void;
  onBack: () => void;
}

export default function TournamentSetup({ onStart, onBack }: TournamentSetupProps) {
  const [tournamentName, setTournamentName] = useState('');
  const [players, setPlayers] = useState<string[]>(['', '']);

  const handleAddPlayer = () => {
    setPlayers([...players, '']);
  };

  const handlePlayerChange = (index: number, value: string) => {
    const newPlayers = [...players];
    newPlayers[index] = value;
    setPlayers(newPlayers);
  };

  const handleRemovePlayer = (index: number) => {
    if (players.length <= 2) return;
    setPlayers(players.filter((_, i) => i !== index));
  };

  const isReady = tournamentName.trim() && players.every(p => p.trim()) && players.length >= 2;

  return (
    <div className="w-[450px] bg-white dark:bg-slate-800 rounded-3xl p-8 shadow-xl z-10 flex flex-col gap-6 border-b-8 border-slate-200 dark:border-slate-900 animate-fade-in">
      <div className="flex flex-col items-center text-center">
        <div className="w-16 h-16 bg-primary rounded-3xl flex items-center justify-center shadow-xl mb-3 transform rotate-3">
          <span className="text-white text-3xl font-black">T</span>
        </div>
        <h1 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
          Tournament Setup
        </h1>
        <p className="text-slate-400 font-bold uppercase tracking-widest text-xs mt-1">Configure your grand battle</p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Tournament Name</label>
          <input
            type="text"
            value={tournamentName}
            onChange={(e) => setTournamentName(e.target.value)}
            placeholder="Intergalactic Open 2026"
            className="w-full px-5 py-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:border-primary outline-none font-bold text-lg transition-all dark:text-white"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1 flex justify-between">
            Participants <span>(Min 2)</span>
          </label>
          <div className="max-h-60 overflow-y-auto pr-2 flex flex-col gap-3 custom-scrollbar">
            {players.map((p, i) => (
              <div key={i} className="flex gap-2">
                <input
                  type="text"
                  value={p}
                  onChange={(e) => handlePlayerChange(i, e.target.value)}
                  placeholder={`Player ${i + 1}`}
                  className="flex-1 px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none font-bold text-base transition-all dark:text-white"
                />
                {players.length > 2 && (
                  <button
                    onClick={() => handleRemovePlayer(i)}
                    className="w-12 bg-red-50 dark:bg-red-900/20 text-red-500 rounded-xl border-2 border-red-100 dark:border-red-900/40 hover:bg-red-100 transition-colors font-black"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            onClick={handleAddPlayer}
            className="w-full py-3 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 text-slate-400 dark:text-slate-500 font-black hover:border-primary hover:text-primary transition-all text-sm uppercase tracking-widest"
          >
            + Add Player
          </button>
        </div>
      </div>

      <div className="flex gap-4 pt-2">
        <button 
          onClick={onBack}
          className="flex-1 duo-btn bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shadow-[0_4px_0_0_#e2e8f0] active:shadow-none"
        >
          Cancel
        </button>
        <button
          disabled={!isReady}
          onClick={() => onStart(tournamentName, players)}
          className="flex-[2] duo-btn duo-btn-primary disabled:opacity-50 disabled:grayscale"
        >
          Generate Bracket
        </button>
      </div>
    </div>
  );
}
