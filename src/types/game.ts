export type CharacterId =
  | 'king'
  | 'queen'
  | 'minister'
  | 'commander'
  | 'soldier'
  | 'merchant'
  | 'police'
  | 'thief';

export type ScoringType = 'fixed' | 'police' | 'thief';

export interface Character {
  id: CharacterId;
  name: string;
  malayalamName: string;
  translationKey: string;
  descriptionKey: string;
  basePoints: number;
  scoringType: ScoringType;
  illustration: string;
  icon: string;
  accentColor: string;
  badgeBg: string;
  borderColor: string;
}

export type PlayerType = 'human' | 'computer';

export type ComputerPersonality =
  | 'calm'
  | 'confident'
  | 'funny'
  | 'suspicious'
  | 'quiet'
  | 'playful'
  | 'competitive';

export interface Player {
  id: string;
  profileId: string | null;
  name: string;
  avatar: string;
  playerType: PlayerType;
  computerPersonality?: ComputerPersonality;
  totalScore: number;
}

export type GameMode = 'single' | 'local' | 'mixed' | 'online';

export type GameTheme = 'modern' | 'classroom' | 'notebook' | 'kerala' | 'palace';

export type Language = 'en' | 'ml';

export type ComputerSpeed = 'fast' | 'normal' | 'dramatic';

export interface ScoringRules {
  isStandard: boolean;
  pointsByCharacter: Record<CharacterId, number>;
  policeCorrectPoints: number;
  policeWrongPoints: number;
  thiefCaughtPoints: number;
  thiefEscapePoints: number;
}

export interface GameConfig {
  gameId: string;
  gameMode: GameMode;
  humanPlayerCount: number;
  computerPlayerCount: number;
  totalParticipants: number;
  totalRounds: number;
  activeCharacterIds: CharacterId[];
  theme: GameTheme;
  language: Language;
  guessingTimerSeconds: number | null;
  scoringRules: ScoringRules;
}

export type GamePhase =
  | 'GAME_SETUP'
  | 'ROUND_INTRO'
  | 'SHUFFLING'
  | 'CHIT_SELECTION'
  | 'PRIVATE_REVEAL'
  | 'POLICE_ANNOUNCEMENT'
  | 'GUESSING'
  | 'CHARACTER_REVEAL'
  | 'ROUND_RESULTS'
  | 'GAME_COMPLETED'
  | 'PAUSED';

export interface ShuffledChit {
  chitId: string;
  slotIndex: number;
  rotation: number;
  offsetX: number;
  offsetY: number;
  selectedByPlayerId: string | null;
}

export interface RoundState {
  roundId: string;
  roundNumber: number;
  phase: GamePhase;
  shuffledChits: ShuffledChit[];
  chitCharacterMap: Record<string, CharacterId>;
  characterAssignments: Record<string, CharacterId>;
  revealedPlayerIds: string[];
  /** For pass-and-play privacy gate before a human player's turn or private reveal */
  privacyReadyForPlayerId: string | null;
  /** Currently revealed player ID in PRIVATE_REVEAL phase */
  activeRevealPlayerId: string | null;
  turnOrder: string[];
  currentTurnIndex: number;
  currentPlayerId: string | null;
  policePlayerId: string | null;
  selectedSuspectId: string | null;
  guessConfirmed: boolean;
  startedAt: number;
}

export interface RoundPlayerResult {
  playerId: string;
  characterId: CharacterId;
  previousScore: number;
  roundScore: number;
  cumulativeScore: number;
  rank: number;
  previousRank: number;
  rankDelta: number;
}

export interface RoundResult {
  roundId: string;
  roundNumber: number;
  policePlayerId: string;
  thiefPlayerId: string;
  guessedPlayerId: string;
  isCorrectGuess: boolean;
  playerResults: RoundPlayerResult[];
  completedAt: number;
}

export type GameStatus = 'in_progress' | 'paused' | 'completed' | 'abandoned';

export interface GameState {
  version: number;
  config: GameConfig;
  players: Player[];
  currentRound: number;
  currentPhase: GamePhase;
  phaseBeforePause: GamePhase | null;
  activeRound: RoundState | null;
  roundHistory: RoundResult[];
  status: GameStatus;
  createdAt: number;
  updatedAt: number;
}

export interface FinalRanking {
  playerId: string;
  playerName: string;
  avatar: string;
  playerType: PlayerType;
  rank: number;
  totalScore: number;
  isWinner: boolean;
  policeAttempts: number;
  policeCorrect: number;
  thiefAssignments: number;
  thiefEscapes: number;
}

export interface GameResult {
  version: number;
  gameId: string;
  config: GameConfig;
  players: Player[];
  roundHistory: RoundResult[];
  finalRankings: FinalRanking[];
  winnerIds: string[];
  completedAt: number;
}

export interface PlayerProfile {
  id: string;
  displayName: string;
  avatar: string;
  preferredLanguage: Language;
  gamesPlayed: number;
  gamesWon: number;
  lifetimePoints: number;
  highestGameScore: number;
  highestAvgScorePerRound: number;
  totalRoundsPlayed: number;
  policeAttempts: number;
  correctPoliceGuesses: number;
  thiefAssignments: number;
  successfulEscapes: number;
  currentWinStreak: number;
  bestWinStreak: number;
  characterCounts: Record<CharacterId, number>;
  createdAt: number;
  updatedAt: number;
}

export interface PlayerStatistics {
  profileId: string;
  displayName: string;
  avatar: string;
  totalGamesPlayed: number;
  totalGamesWon: number;
  winPercentage: number;
  totalRoundsPlayed: number;
  lifetimePoints: number;
  averageScorePerGame: number;
  averageScorePerRound: number;
  highestGameScore: number;
  highestAverageScorePerRound: number;
  policeAssignments: number;
  correctPoliceGuesses: number;
  incorrectPoliceGuesses: number;
  policeAccuracy: number;
  thiefAssignments: number;
  successfulEscapes: number;
  timesCaught: number;
  thiefEscapeRate: number;
  characterDistribution: Record<CharacterId, number>;
  currentWinStreak: number;
  bestWinStreak: number;
  recentGameScores: Array<{
    gameId: string;
    date: number;
    score: number;
    rounds: number;
    avgPerRound: number;
    won: boolean;
  }>;
}

export type AchievementId =
  | 'first_game'
  | 'first_victory'
  | 'catch_master'
  | 'escape_artist'
  | 'royal_luck'
  | 'full_house'
  | 'marathon_player'
  | 'perfect_police'
  | 'veteran'
  | 'childhood_champion';

export interface AchievementDefinition {
  id: AchievementId;
  titleKey: string;
  descriptionKey: string;
  icon: string;
  accentColor: string;
  target: number;
}

export interface UnlockedAchievement {
  achievementId: AchievementId;
  unlockedAt: number;
  gameId: string;
}

export interface AppSettings {
  version: number;
  language: Language;
  theme: GameTheme;
  soundEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  reducedMotion: boolean;
  computerSpeed: ComputerSpeed;
  defaultParticipants: number;
  defaultRounds: number;
  defaultMode: GameMode;
  defaultGuessingTimerSeconds: number | null;
  customScoringRules: ScoringRules;
}
