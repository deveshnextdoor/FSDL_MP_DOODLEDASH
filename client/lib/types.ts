export type Player = {
  id: string;
  username: string;
  avatar: string;
  score: number;
  correctGuesses: number;
  powerUp: string | null;
  activeEffects: {
    doublePoints: boolean;
  };
  powerUpHistory?: string[];
};

export type ChatMessage = {
  type: 'chat' | 'system' | 'correct' | 'powerup';
  username?: string;
  text: string;
  senderId?: string;
};

export type RoomInfo = {
  theme: string;
  rounds: number;
};

export type TournamentMatch = {
  id: string;
  player1: string;
  player2: string;
  winner: string | null;
  status: 'waiting' | 'ongoing' | 'completed';
};

export type TournamentRound = {
  roundNumber: number;
  matches: TournamentMatch[];
};

export type TournamentState = {
  name: string;
  players: string[];
  rounds: TournamentRound[];
  currentRound: number;
  winner: string | null;
  status: 'waiting' | 'ongoing' | 'completed';
};
