import type { Character, CharacterId, ScoringRules } from '@/types/game';

export const CHARACTERS: Record<CharacterId, Character> = {
  king: {
    id: 'king',
    name: 'King',
    malayalamName: 'രാജാവ്',
    translationKey: 'characters.king.name',
    descriptionKey: 'characters.king.description',
    basePoints: 1000,
    scoringType: 'fixed',
    illustration: '/characters/king.svg',
    icon: 'Crown',
    accentColor: '#D97706',
    badgeBg: 'rgba(217, 119, 6, 0.16)',
    borderColor: '#F59E0B',
  },
  queen: {
    id: 'queen',
    name: 'Queen',
    malayalamName: 'രാജ്ഞി',
    translationKey: 'characters.queen.name',
    descriptionKey: 'characters.queen.description',
    basePoints: 900,
    scoringType: 'fixed',
    illustration: '/characters/queen.svg',
    icon: 'Sparkles',
    accentColor: '#DB2777',
    badgeBg: 'rgba(219, 39, 119, 0.16)',
    borderColor: '#EC4899',
  },
  minister: {
    id: 'minister',
    name: 'Minister',
    malayalamName: 'മന്ത്രി',
    translationKey: 'characters.minister.name',
    descriptionKey: 'characters.minister.description',
    basePoints: 800,
    scoringType: 'fixed',
    illustration: '/characters/minister.svg',
    icon: 'ScrollText',
    accentColor: '#7C3AED',
    badgeBg: 'rgba(124, 58, 237, 0.16)',
    borderColor: '#8B5CF6',
  },
  commander: {
    id: 'commander',
    name: 'Commander',
    malayalamName: 'സേനാപതി',
    translationKey: 'characters.commander.name',
    descriptionKey: 'characters.commander.description',
    basePoints: 700,
    scoringType: 'fixed',
    illustration: '/characters/commander.svg',
    icon: 'Shield',
    accentColor: '#EA580C',
    badgeBg: 'rgba(234, 88, 12, 0.16)',
    borderColor: '#F97316',
  },
  soldier: {
    id: 'soldier',
    name: 'Soldier',
    malayalamName: 'പട്ടാളക്കാരൻ',
    translationKey: 'characters.soldier.name',
    descriptionKey: 'characters.soldier.description',
    basePoints: 600,
    scoringType: 'fixed',
    illustration: '/characters/soldier.svg',
    icon: 'Swords',
    accentColor: '#059669',
    badgeBg: 'rgba(5, 150, 105, 0.16)',
    borderColor: '#10B981',
  },
  merchant: {
    id: 'merchant',
    name: 'Merchant',
    malayalamName: 'വ്യാപാരി',
    translationKey: 'characters.merchant.name',
    descriptionKey: 'characters.merchant.description',
    basePoints: 400,
    scoringType: 'fixed',
    illustration: '/characters/merchant.svg',
    icon: 'Coins',
    accentColor: '#0284C7',
    badgeBg: 'rgba(2, 132, 199, 0.16)',
    borderColor: '#0EA5E9',
  },
  police: {
    id: 'police',
    name: 'Police',
    malayalamName: 'പോലീസ്',
    translationKey: 'characters.police.name',
    descriptionKey: 'characters.police.description',
    basePoints: 100,
    scoringType: 'police',
    illustration: '/characters/police.svg',
    icon: 'BadgeCheck',
    accentColor: '#2563EB',
    badgeBg: 'rgba(37, 99, 235, 0.16)',
    borderColor: '#3B82F6',
  },
  thief: {
    id: 'thief',
    name: 'Thief',
    malayalamName: 'കള്ളൻ',
    translationKey: 'characters.thief.name',
    descriptionKey: 'characters.thief.description',
    basePoints: 100,
    scoringType: 'thief',
    illustration: '/characters/thief.svg',
    icon: 'Footprints',
    accentColor: '#DC2626',
    badgeBg: 'rgba(220, 38, 38, 0.16)',
    borderColor: '#EF4444',
  },
};

export const CHARACTER_ORDER: CharacterId[] = [
  'king',
  'queen',
  'minister',
  'commander',
  'soldier',
  'merchant',
  'police',
  'thief',
];

export const MANDATORY_CHARACTERS: CharacterId[] = ['police', 'thief'];

export const OPTIONAL_CHARACTERS: CharacterId[] = [
  'king',
  'queen',
  'minister',
  'commander',
  'soldier',
  'merchant',
];

export const PARTICIPANT_CHARACTER_PRESETS: Record<number, CharacterId[]> = {
  3: ['king', 'police', 'thief'],
  4: ['king', 'minister', 'police', 'thief'],
  5: ['king', 'queen', 'minister', 'police', 'thief'],
  6: ['king', 'queen', 'minister', 'soldier', 'police', 'thief'],
  7: ['king', 'queen', 'minister', 'commander', 'soldier', 'police', 'thief'],
  8: ['king', 'queen', 'minister', 'commander', 'soldier', 'merchant', 'police', 'thief'],
};

export const STANDARD_SCORING_RULES: ScoringRules = {
  isStandard: true,
  pointsByCharacter: {
    king: 1000,
    queen: 900,
    minister: 800,
    commander: 700,
    soldier: 600,
    merchant: 400,
    police: 100,
    thief: 100,
  },
  policeCorrectPoints: 100,
  policeWrongPoints: 0,
  thiefCaughtPoints: 0,
  thiefEscapePoints: 100,
};

export const MIN_PARTICIPANTS = 3;
export const MAX_PARTICIPANTS = 8;
export const MIN_MULTIPLAYER_HUMANS = 3;
export const MIN_ROUNDS = 4;
export const MAX_ROUNDS = 16;
export const DEFAULT_ROUNDS = 8;
export const ROUND_QUICK_OPTIONS = [4, 8, 12, 16] as const;
export const STANDARD_EIGHT_PLAYER_ROUND_TOTAL = 4500;
