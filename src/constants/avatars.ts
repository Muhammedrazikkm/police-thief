import type { ComputerPersonality } from '@/types/game';

export interface AvatarOption {
  id: string;
  label: string;
  bgColor: string;
  accentColor: string;
  emoji: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'avatar-1', label: 'Aarav', bgColor: '#1E3A8A', accentColor: '#93C5FD', emoji: '🦁' },
  { id: 'avatar-2', label: 'Meera', bgColor: '#831843', accentColor: '#F9A8D4', emoji: '🦚' },
  { id: 'avatar-3', label: 'Kiran', bgColor: '#065F46', accentColor: '#6EE7B7', emoji: '🦊' },
  { id: 'avatar-4', label: 'Diya', bgColor: '#7C2D12', accentColor: '#FDBA74', emoji: '🐯' },
  { id: 'avatar-5', label: 'Rohan', bgColor: '#4C1D95', accentColor: '#C4B5FD', emoji: '🦉' },
  { id: 'avatar-6', label: 'Ananya', bgColor: '#0F766E', accentColor: '#5EEAD4', emoji: '🦋' },
  { id: 'avatar-7', label: 'Vikram', bgColor: '#991B1B', accentColor: '#FCA5A5', emoji: '🦅' },
  { id: 'avatar-8', label: 'Lakshmi', bgColor: '#92400E', accentColor: '#FCD34D', emoji: '🐘' },
  { id: 'avatar-9', label: 'Dev', bgColor: '#1E293B', accentColor: '#94A3B8', emoji: '🐺' },
  { id: 'avatar-10', label: 'Nila', bgColor: '#3B0764', accentColor: '#D8B4FE', emoji: '🌙' },
  { id: 'avatar-11', label: 'Bot Alpha', bgColor: '#0369A1', accentColor: '#7DD3FC', emoji: '🤖' },
  { id: 'avatar-12', label: 'Bot Spark', bgColor: '#374151', accentColor: '#D1D5DB', emoji: '🎭' },
];

export const DEFAULT_COMPUTER_NAMES = [
  'Kuttappan',
  'Appu',
  'Ammu',
  'Chinnu',
  'Unni',
  'Malootty',
  'Raju',
] as const;

export const COMPUTER_PERSONALITIES: ComputerPersonality[] = [
  'calm',
  'confident',
  'funny',
  'suspicious',
  'quiet',
  'playful',
  'competitive',
];

export const COMPUTER_PERSONALITY_LINES: Record<
  ComputerPersonality,
  { select: string[]; policeGuess: string[]; reactionWin: string[]; reactionLose: string[] }
> = {
  calm: {
    select: ['Picking a quiet chit...', 'Taking my turn calmly.'],
    policeGuess: ['Let me observe everyone carefully.', 'I think I see a clue.'],
    reactionWin: ['Steady focus pays off.', 'Just as expected.'],
    reactionLose: ['Well played, thief.', 'Next round will tell.'],
  },
  confident: {
    select: ['This chit feels lucky!', 'Watch me pull the King!'],
    policeGuess: ['No thief escapes my radar!', 'Aha, I know who it is!'],
    reactionWin: ['Nailed it! Easy!', 'Too sharp for you!'],
    reactionLose: ['A rare slip—wait for the next round!', 'Lucky escape!'],
  },
  funny: {
    select: ['Eeny, meeny, miny, chit!', 'Hope it is not Kallan again!'],
    policeGuess: ['Wait, why are you smiling like that?', 'My nose smells a thief!'],
    reactionWin: ['Caught red-handed! Haha!', 'No running away from me!'],
    reactionLose: ['Oops! Wrong person! Sorry!', 'The thief tricked us all!'],
  },
  suspicious: {
    select: ['Checking the edges of this chit...', 'Nobody peek!'],
    policeGuess: ['Hmm... everyone looks suspicious.', 'Your eyes gave it away!'],
    reactionWin: ['I knew something was off!', 'My instincts never lie.'],
    reactionLose: ['Who fooled me?!', 'That poker face was too good!'],
  },
  quiet: {
    select: ['...', 'Choosing silently.'],
    policeGuess: ['...', 'Making my choice.'],
    reactionWin: ['Gotcha.', 'Done.'],
    reactionLose: ['Hmm.', 'Escaped.'],
  },
  playful: {
    select: ['Spinning the paper chit!', 'Ooh, crisp paper fold!'],
    policeGuess: ['Tag! You are the Thief!', 'Let us see who is hiding!'],
    reactionWin: ['Woohoo! Caught the Kallan!', 'High five!'],
    reactionLose: ['Hehe, nice escape!', 'What a twist!'],
  },
  competitive: {
    select: ['Every point counts!', 'Going for top rank!'],
    policeGuess: ['Locking in my target.', 'Time to claim those 100 points.'],
    reactionWin: ['Points secured!', 'Moving up the board!'],
    reactionLose: ['Costly miss!', 'I will win it back!'],
  },
};
