import { DEFAULT_ROUNDS, MAX_PARTICIPANTS, MAX_ROUNDS, MIN_PARTICIPANTS, MIN_ROUNDS, STANDARD_SCORING_RULES } from '@/constants/characters';
import { sanitizeRestoredGameState } from '@/engine/game-engine';
import { GameStateSchema } from '@/schemas/game-schemas';
import type { AppSettings, GameState } from '@/types/game';

const SETTINGS_KEY = 'pk_app_settings_v1';
const ACTIVE_GAME_KEY = 'pk_active_game_v1';
const ACTIVE_TAB_LOCK_KEY = 'pk_active_tab_lock_v1';
let activeTabId: string | null = null;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  version: 1,
  language: 'en',
  theme: 'modern',
  soundEnabled: true,
  musicEnabled: false,
  sfxVolume: 0.75,
  musicVolume: 0.35,
  reducedMotion: false,
  computerSpeed: 'normal',
  defaultParticipants: 4,
  defaultRounds: DEFAULT_ROUNDS,
  defaultMode: 'single',
  defaultGuessingTimerSeconds: null,
  customScoringRules: STANDARD_SCORING_RULES,
};

export function loadAppSettings(): AppSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_APP_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const rounds =
      typeof parsed.defaultRounds === 'number' &&
      parsed.defaultRounds >= MIN_ROUNDS &&
      parsed.defaultRounds <= MAX_ROUNDS
        ? parsed.defaultRounds
        : DEFAULT_ROUNDS;

    const participants =
      typeof parsed.defaultParticipants === 'number' &&
      parsed.defaultParticipants >= MIN_PARTICIPANTS &&
      parsed.defaultParticipants <= MAX_PARTICIPANTS
        ? parsed.defaultParticipants
        : 4;

    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
      defaultRounds: rounds,
      defaultParticipants: participants,
      customScoringRules: parsed.customScoringRules ?? STANDARD_SCORING_RULES,
    };
  } catch (err) {
    console.warn('Corrupted settings in LocalStorage, restoring defaults:', err);
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save settings to LocalStorage:', err);
  }
}

export function resetAppSettings(): AppSettings {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(SETTINGS_KEY);
    } catch {
      // ignore
    }
  }
  return DEFAULT_APP_SETTINGS;
}

export function loadActiveGameState(): {
  game: GameState | null;
  corrupted: boolean;
} {
  if (typeof window === 'undefined') {
    return { game: null, corrupted: false };
  }
  try {
    const raw = window.localStorage.getItem(ACTIVE_GAME_KEY);
    if (!raw) return { game: null, corrupted: false };
    const parsedJson = JSON.parse(raw);
    const validation = GameStateSchema.safeParse(parsedJson);
    if (!validation.success) {
      console.warn('Invalid saved game state schema:', validation.error);
      return { game: null, corrupted: true };
    }
    const game = sanitizeRestoredGameState(parsedJson as GameState);
    if (game.status === 'completed' || game.status === 'abandoned') {
      return { game: null, corrupted: false };
    }
    return { game, corrupted: false };
  } catch (err) {
    console.warn('Corrupted active game in LocalStorage:', err);
    return { game: null, corrupted: true };
  }
}

export function saveActiveGameState(state: GameState | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (activeTabId) {
      const lockRaw = window.localStorage.getItem(ACTIVE_TAB_LOCK_KEY);
      if (lockRaw) {
        const lock = JSON.parse(lockRaw) as { tabId?: string };
        if (lock.tabId !== activeTabId) {
          console.warn('Ignored active game update from an inactive browser tab');
          return false;
        }
      }
    }
    if (!state || state.status === 'completed' || state.status === 'abandoned') {
      window.localStorage.removeItem(ACTIVE_GAME_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_GAME_KEY, JSON.stringify(state));
    }
    return true;
  } catch (err) {
    console.error('Failed to persist active game state:', err);
    return false;
  }
}

export function clearActiveGameState(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (activeTabId) {
      const lockRaw = window.localStorage.getItem(ACTIVE_TAB_LOCK_KEY);
      if (lockRaw) {
        const lock = JSON.parse(lockRaw) as { tabId?: string };
        if (lock.tabId !== activeTabId) {
          console.warn('Ignored active game clear from an inactive browser tab');
          return false;
        }
      }
    }
    window.localStorage.removeItem(ACTIVE_GAME_KEY);
    return true;
  } catch (err) {
    console.error('Failed to clear active game state:', err);
    return false;
  }
}

export function registerTabSession(tabId: string): void {
  if (typeof window === 'undefined') return;
  activeTabId = tabId;
  try {
    window.localStorage.setItem(
      ACTIVE_TAB_LOCK_KEY,
      JSON.stringify({ tabId, timestamp: Date.now() })
    );
  } catch {
    // ignore
  }
}

export function getTabSessionKey(): string {
  return ACTIVE_TAB_LOCK_KEY;
}

export function getActiveGameKey(): string {
  return ACTIVE_GAME_KEY;
}

export function refreshTabSession(): void {
  if (typeof window === 'undefined' || !activeTabId) return;
  try {
    const lockRaw = window.localStorage.getItem(ACTIVE_TAB_LOCK_KEY);
    const lock = lockRaw ? JSON.parse(lockRaw) as { tabId?: string; timestamp?: number } : null;
    if (!lock || lock.tabId === activeTabId || (lock.timestamp ?? 0) < Date.now() - 10_000) {
      registerTabSession(activeTabId);
    }
  } catch {
    registerTabSession(activeTabId);
  }
}
