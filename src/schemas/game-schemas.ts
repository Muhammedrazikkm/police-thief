import { z } from 'zod';
import {
  MAX_PARTICIPANTS,
  MAX_ROUNDS,
  MIN_MULTIPLAYER_HUMANS,
  MIN_PARTICIPANTS,
  MIN_ROUNDS,
} from '@/constants/characters';

export const CharacterIdSchema = z.enum([
  'king',
  'queen',
  'minister',
  'commander',
  'soldier',
  'merchant',
  'police',
  'thief',
]);

export const GameModeSchema = z.enum(['single', 'local', 'mixed', 'online']);
export const GameThemeSchema = z.enum(['modern', 'classroom', 'notebook', 'kerala', 'palace']);
export const LanguageSchema = z.enum(['en', 'ml']);
export const PlayerTypeSchema = z.enum(['human', 'computer']);
export const ComputerPersonalitySchema = z.enum([
  'calm',
  'confident',
  'funny',
  'suspicious',
  'quiet',
  'playful',
  'competitive',
]);

export const PlayerInputSchema = z.object({
  id: z.string().min(1),
  profileId: z.string().nullable(),
  name: z
    .string()
    .trim()
    .min(1, 'Player name is required')
    .max(24, 'Player name must be 24 characters or fewer'),
  avatar: z.string().min(1),
  playerType: PlayerTypeSchema,
  computerPersonality: ComputerPersonalitySchema.optional(),
  totalScore: z.number().int().min(0),
});

export const ScoringRulesSchema = z.object({
  isStandard: z.boolean(),
  pointsByCharacter: z.object({
    king: z.number().int().min(0).max(10000),
    queen: z.number().int().min(0).max(10000),
    minister: z.number().int().min(0).max(10000),
    commander: z.number().int().min(0).max(10000),
    soldier: z.number().int().min(0).max(10000),
    merchant: z.number().int().min(0).max(10000),
    police: z.number().int().min(0).max(10000),
    thief: z.number().int().min(0).max(10000),
  }),
  policeCorrectPoints: z.number().int().min(0).max(10000),
  policeWrongPoints: z.number().int().min(0).max(10000),
  thiefCaughtPoints: z.number().int().min(0).max(10000),
  thiefEscapePoints: z.number().int().min(0).max(10000),
});

export const GameConfigSchema = z
  .object({
    gameId: z.string().min(1),
    gameMode: GameModeSchema,
    humanPlayerCount: z.number().int().min(1).max(MAX_PARTICIPANTS),
    computerPlayerCount: z.number().int().min(0).max(MAX_PARTICIPANTS - 1),
    totalParticipants: z.number().int().min(MIN_PARTICIPANTS).max(MAX_PARTICIPANTS),
    totalRounds: z.number().int().min(MIN_ROUNDS).max(MAX_ROUNDS),
    activeCharacterIds: z.array(CharacterIdSchema).min(MIN_PARTICIPANTS).max(MAX_PARTICIPANTS),
    theme: GameThemeSchema,
    language: LanguageSchema,
    guessingTimerSeconds: z.number().int().min(10).max(120).nullable(),
    scoringRules: ScoringRulesSchema,
  })
  .superRefine((data, ctx) => {
    if (data.humanPlayerCount + data.computerPlayerCount !== data.totalParticipants) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Human + computer counts must equal total participants',
        path: ['totalParticipants'],
      });
    }

    if (data.gameMode === 'single') {
      if (data.humanPlayerCount !== 1 || data.computerPlayerCount < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Single player requires 1 human and at least 2 computer players',
          path: ['humanPlayerCount'],
        });
      }
    } else if (data.gameMode === 'local') {
      if (data.humanPlayerCount < MIN_MULTIPLAYER_HUMANS || data.computerPlayerCount !== 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Local multiplayer requires 3 to 8 human players and 0 computers',
          path: ['humanPlayerCount'],
        });
      }
    } else if (data.gameMode === 'mixed') {
      if (data.humanPlayerCount < MIN_MULTIPLAYER_HUMANS || data.computerPlayerCount < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Mixed multiplayer requires at least 3 humans and at least 1 computer player',
          path: ['humanPlayerCount'],
        });
      }
    }

    const uniqueChars = new Set(data.activeCharacterIds);
    if (uniqueChars.size !== data.activeCharacterIds.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Active characters must be unique',
        path: ['activeCharacterIds'],
      });
    }
    if (!uniqueChars.has('police') || !uniqueChars.has('thief')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Police and Thief must always be included',
        path: ['activeCharacterIds'],
      });
    }
    if (data.activeCharacterIds.length !== data.totalParticipants) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Active character count must equal total participants',
        path: ['activeCharacterIds'],
      });
    }
  });

export const SetupFormSchema = z
  .object({
    gameMode: GameModeSchema,
    humanPlayerCount: z.number().int().min(1).max(MAX_PARTICIPANTS),
    computerPlayerCount: z.number().int().min(0).max(MAX_PARTICIPANTS - 1),
    totalRounds: z.number().int().min(MIN_ROUNDS).max(MAX_ROUNDS),
    activeCharacterIds: z.array(CharacterIdSchema),
    theme: GameThemeSchema,
    language: LanguageSchema,
    guessingTimerSeconds: z.number().int().min(10).max(120).nullable(),
    players: z.array(
      z.object({
        id: z.string(),
        profileId: z.string().nullable(),
        name: z.string().trim().min(1, 'Name required').max(24, 'Max 24 chars'),
        avatar: z.string().min(1),
        playerType: PlayerTypeSchema,
        computerPersonality: ComputerPersonalitySchema.optional(),
      })
    ),
  })
  .superRefine((data, ctx) => {
    const total = data.humanPlayerCount + data.computerPlayerCount;
    if (total < MIN_PARTICIPANTS || total > MAX_PARTICIPANTS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Total participants must be between ${MIN_PARTICIPANTS} and ${MAX_PARTICIPANTS}`,
        path: ['humanPlayerCount'],
      });
    }
    if (data.players.length !== total) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Player list length must match total participants',
        path: ['players'],
      });
    }
    const normalizedNames = data.players.map((p) => p.name.trim().toLowerCase());
    const seen = new Set<string>();
    normalizedNames.forEach((name, idx) => {
      if (name && seen.has(name)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Player names must be unique',
          path: ['players', idx, 'name'],
        });
      }
      seen.add(name);
    });
  });

export const ShuffledChitSchema = z.object({
  chitId: z.string().min(1),
  slotIndex: z.number().int().min(0),
  rotation: z.number(),
  offsetX: z.number(),
  offsetY: z.number(),
  selectedByPlayerId: z.string().nullable(),
});

export const RoundStateSchema = z.object({
  roundId: z.string().min(1),
  roundNumber: z.number().int().min(1).max(MAX_ROUNDS),
  phase: z.enum([
    'GAME_SETUP',
    'ROUND_INTRO',
    'SHUFFLING',
    'CHIT_SELECTION',
    'PRIVATE_REVEAL',
    'POLICE_ANNOUNCEMENT',
    'GUESSING',
    'CHARACTER_REVEAL',
    'ROUND_RESULTS',
    'GAME_COMPLETED',
    'PAUSED',
  ]),
  shuffledChits: z.array(ShuffledChitSchema),
  chitCharacterMap: z.record(z.string(), CharacterIdSchema),
  characterAssignments: z.record(z.string(), CharacterIdSchema),
  revealedPlayerIds: z.array(z.string()),
  privacyReadyForPlayerId: z.string().nullable(),
  activeRevealPlayerId: z.string().nullable(),
  turnOrder: z.array(z.string()),
  currentTurnIndex: z.number().int().min(0),
  currentPlayerId: z.string().nullable(),
  policePlayerId: z.string().nullable(),
  selectedSuspectId: z.string().nullable(),
  guessConfirmed: z.boolean(),
  startedAt: z.number(),
});

export const RoundPlayerResultSchema = z.object({
  playerId: z.string().min(1),
  characterId: CharacterIdSchema,
  previousScore: z.number().int().min(0),
  roundScore: z.number().int(),
  cumulativeScore: z.number().int().min(0),
  rank: z.number().int().min(1),
  previousRank: z.number().int().min(1),
  rankDelta: z.number().int(),
});

export const RoundResultSchema = z.object({
  roundId: z.string().min(1),
  roundNumber: z.number().int().min(1).max(MAX_ROUNDS),
  policePlayerId: z.string().min(1),
  thiefPlayerId: z.string().min(1),
  guessedPlayerId: z.string().min(1),
  isCorrectGuess: z.boolean(),
  playerResults: z.array(RoundPlayerResultSchema),
  completedAt: z.number(),
});

export const GameStateSchema = z.object({
  version: z.number().int(),
  config: GameConfigSchema,
  players: z.array(PlayerInputSchema).min(MIN_PARTICIPANTS).max(MAX_PARTICIPANTS),
  currentRound: z.number().int().min(1).max(MAX_ROUNDS),
  currentPhase: z.enum([
    'GAME_SETUP',
    'ROUND_INTRO',
    'SHUFFLING',
    'CHIT_SELECTION',
    'PRIVATE_REVEAL',
    'POLICE_ANNOUNCEMENT',
    'GUESSING',
    'CHARACTER_REVEAL',
    'ROUND_RESULTS',
    'GAME_COMPLETED',
    'PAUSED',
  ]),
  phaseBeforePause: z
    .enum([
      'GAME_SETUP',
      'ROUND_INTRO',
      'SHUFFLING',
      'CHIT_SELECTION',
      'PRIVATE_REVEAL',
      'POLICE_ANNOUNCEMENT',
      'GUESSING',
      'CHARACTER_REVEAL',
      'ROUND_RESULTS',
      'GAME_COMPLETED',
      'PAUSED',
    ])
    .nullable(),
  activeRound: RoundStateSchema.nullable(),
  roundHistory: z.array(RoundResultSchema),
  status: z.enum(['in_progress', 'paused', 'completed', 'abandoned']),
  createdAt: z.number(),
  updatedAt: z.number(),
});
