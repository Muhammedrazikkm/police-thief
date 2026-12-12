import {
  CHARACTER_ORDER,
  MANDATORY_CHARACTERS,
  MAX_PARTICIPANTS,
  MIN_PARTICIPANTS,
  PARTICIPANT_CHARACTER_PRESETS,
} from '@/constants/characters';
import type { CharacterId } from '@/types/game';

export function getActiveCharactersForCount(participantCount: number): CharacterId[] {
  if (
    !Number.isInteger(participantCount) ||
    participantCount < MIN_PARTICIPANTS ||
    participantCount > MAX_PARTICIPANTS
  ) {
    throw new RangeError(
      `Participant count must be between ${MIN_PARTICIPANTS} and ${MAX_PARTICIPANTS}, got ${participantCount}`
    );
  }
  return [...PARTICIPANT_CHARACTER_PRESETS[participantCount]!];
}

export function validateCharacterSelection(
  selected: readonly CharacterId[],
  participantCount: number
): { valid: boolean; error?: string } {
  if (participantCount < MIN_PARTICIPANTS || participantCount > MAX_PARTICIPANTS) {
    return { valid: false, error: 'Participant count must be between 3 and 8.' };
  }
  if (selected.length !== participantCount) {
    return {
      valid: false,
      error: `Selected character count (${selected.length}) must equal participant count (${participantCount}).`,
    };
  }
  const unique = new Set(selected);
  if (unique.size !== selected.length) {
    return { valid: false, error: 'Characters cannot be duplicated within a round.' };
  }
  for (const required of MANDATORY_CHARACTERS) {
    if (!unique.has(required)) {
      return { valid: false, error: 'Police and Thief must always be included.' };
    }
  }
  return { valid: true };
}

export function sortCharactersCanonical(chars: readonly CharacterId[]): CharacterId[] {
  const set = new Set(chars);
  return CHARACTER_ORDER.filter((id) => set.has(id));
}

export function isMandatoryCharacter(id: CharacterId): boolean {
  return MANDATORY_CHARACTERS.includes(id);
}
