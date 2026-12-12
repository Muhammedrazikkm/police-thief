import Dexie, { type Table } from 'dexie';
import type {
  GameResult,
  PlayerProfile,
  UnlockedAchievement,
} from '@/types/game';

export class PoliceKallanDatabase extends Dexie {
  games!: Table<GameResult, string>;
  profiles!: Table<PlayerProfile, string>;
  achievements!: Table<UnlockedAchievement, string>;

  constructor() {
    super('police_and_kallan_db');
    this.version(1).stores({
      games: 'gameId, completedAt, config.gameMode, config.totalParticipants',
      profiles: 'id, displayName, updatedAt, gamesWon, lifetimePoints',
      achievements: 'achievementId, unlockedAt, gameId',
    });
  }
}

let dbInstance: PoliceKallanDatabase | null = null;

export function getDb(): PoliceKallanDatabase | null {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return null;
  }
  if (!dbInstance) {
    dbInstance = new PoliceKallanDatabase();
  }
  return dbInstance;
}

export async function saveGameResult(result: GameResult): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  try {
    await db.games.put(result);
    return true;
  } catch (err) {
    console.error('Failed to save game result to IndexedDB:', err);
    return false;
  }
}

export async function getAllGameResults(): Promise<GameResult[]> {
  const db = getDb();
  if (!db) return [];
  try {
    return await db.games.orderBy('completedAt').reverse().toArray();
  } catch (err) {
    console.error('Failed to load game results from IndexedDB:', err);
    return [];
  }
}

export async function getGameResultById(gameId: string): Promise<GameResult | undefined> {
  const db = getDb();
  if (!db) return undefined;
  try {
    return await db.games.get(gameId);
  } catch (err) {
    console.error('Failed to get game result by ID:', err);
    return undefined;
  }
}

export async function deleteGameResultById(gameId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  try {
    await db.games.delete(gameId);
  } catch (err) {
    console.error('Failed to delete game result:', err);
  }
}

export async function clearAllGameResults(): Promise<void> {
  const db = getDb();
  if (!db) return;
  try {
    await db.games.clear();
  } catch (err) {
    console.error('Failed to clear game history:', err);
  }
}

export async function getAllProfiles(): Promise<PlayerProfile[]> {
  const db = getDb();
  if (!db) return [];
  try {
    return await db.profiles.orderBy('updatedAt').reverse().toArray();
  } catch (err) {
    console.error('Failed to load profiles:', err);
    return [];
  }
}

export async function saveProfile(profile: PlayerProfile): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  try {
    await db.profiles.put(profile);
    return true;
  } catch (err) {
    console.error('Failed to save profile:', err);
    return false;
  }
}

export async function deleteProfileById(profileId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  try {
    await db.profiles.delete(profileId);
  } catch (err) {
    console.error('Failed to delete profile:', err);
  }
}

export async function clearAllProfiles(): Promise<void> {
  const db = getDb();
  if (!db) return;
  try {
    await db.profiles.clear();
  } catch (err) {
    console.error('Failed to clear profiles:', err);
  }
}

export async function getAllUnlockedAchievements(): Promise<UnlockedAchievement[]> {
  const db = getDb();
  if (!db) return [];
  try {
    return await db.achievements.toArray();
  } catch (err) {
    console.error('Failed to load achievements:', err);
    return [];
  }
}

export async function saveUnlockedAchievements(
  items: readonly UnlockedAchievement[]
): Promise<boolean> {
  if (items.length === 0) return true;
  const db = getDb();
  if (!db) return false;
  try {
    await db.achievements.bulkPut([...items]);
    return true;
  } catch (err) {
    console.error('Failed to save achievements:', err);
    return false;
  }
}

export async function clearAllAchievements(): Promise<void> {
  const db = getDb();
  if (!db) return;
  try {
    await db.achievements.clear();
  } catch (err) {
    console.error('Failed to clear achievements:', err);
  }
}
