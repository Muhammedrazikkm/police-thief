'use client';

import { create } from 'zustand';
import {
  advanceAfterRoundResults,
  beginShuffling,
  buildGameResult,
  completeShuffling,
  confirmPoliceGuess,
  confirmPrivacyReady,
  createNewGame,
  finalizeCurrentRound,
  hidePrivateReveal,
  pauseGame,
  proceedToGuessing,
  resumeGame,
  selectChit,
  selectSuspect,
} from '@/engine/game-engine';
import {
  evaluateAchievements,
  updateProfileFromGameResult,
} from '@/engine/statistics-engine';
import { audioManager } from '@/services/audio/audio-manager';
import {
  getAllGameResults,
  getAllProfiles,
  getAllUnlockedAchievements,
  saveGameResult,
  saveProfile,
  saveUnlockedAchievements,
} from '@/services/storage/db';
import {
  clearActiveGameState,
  loadActiveGameState,
  saveActiveGameState,
} from '@/services/storage/local-storage';
import type {
  GameConfig,
  GameResult,
  GameState,
  Player,
  UnlockedAchievement,
} from '@/types/game';
import { generateId } from '@/utils/id';

interface GameStoreState {
  game: GameState | null;
  lastCompletedResult: GameResult | null;
  newlyUnlockedAchievements: UnlockedAchievement[];
  hasSavedCorruptedState: boolean;
  hasRestoredGame: boolean;
  hydrated: boolean;
  errorMessage: string | null;

  hydrate: () => void;
  startNewGame: (config: GameConfig, players: readonly Player[]) => void;
  restartCurrentGame: () => void;
  abandonCurrentGame: () => void;
  dismissCorruptedNotice: () => void;
  dismissRestoredNotice: () => void;
  clearError: () => void;

  startRoundShuffle: () => void;
  finishRoundShuffle: () => void;
  confirmPlayerPrivacy: (playerId: string) => void;
  pickChit: (playerId: string, chitId: string) => void;
  hideRevealAndAdvance: (playerId: string) => void;
  enterGuessingPhase: () => void;
  highlightSuspect: (suspectId: string) => void;
  submitPoliceGuess: (suspectIdOverride?: string) => void;
  finalizeRoundScores: () => void;
  proceedNextRoundOrFinish: () => Promise<void>;
  pauseActiveGame: () => void;
  resumeActiveGame: () => void;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  game: null,
  lastCompletedResult: null,
  newlyUnlockedAchievements: [],
  hasSavedCorruptedState: false,
  hasRestoredGame: false,
  hydrated: false,
  errorMessage: null,

  hydrate: () => {
    const { game, corrupted } = loadActiveGameState();
    set({
      game,
      hasSavedCorruptedState: corrupted,
      hasRestoredGame: game !== null,
      hydrated: true,
    });
  },

  startNewGame: (config, players) => {
    try {
      const nextGame = createNewGame(config, players);
      if (!saveActiveGameState(nextGame)) {
        set({ errorMessage: 'Unable to save the active game. Check browser storage and retry.' });
        return;
      }
      set({
        game: nextGame,
        lastCompletedResult: null,
        newlyUnlockedAchievements: [],
        hasRestoredGame: false,
        errorMessage: null,
      });
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Failed to start game' });
    }
  },

  restartCurrentGame: () => {
    const current = get().game;
    if (!current) return;
    const freshConfig: GameConfig = {
      ...current.config,
      gameId: generateId('game'),
    };
    const freshPlayers = current.players.map((p) => ({ ...p, totalScore: 0 }));
    const restarted = createNewGame(freshConfig, freshPlayers);
    if (!saveActiveGameState(restarted)) {
      set({ errorMessage: 'Unable to save the restarted game. Check browser storage and retry.' });
      return;
    }
    set({
      game: restarted,
      lastCompletedResult: null,
      newlyUnlockedAchievements: [],
      hasRestoredGame: false,
      errorMessage: null,
    });
  },

  abandonCurrentGame: () => {
    if (!clearActiveGameState()) {
      set({ errorMessage: 'Unable to clear the active game. Check browser storage and retry.' });
      return;
    }
    set({
      game: null,
      hasRestoredGame: false,
      errorMessage: null,
    });
  },

  dismissCorruptedNotice: () => {
    if (clearActiveGameState()) {
      set({ hasSavedCorruptedState: false });
    } else {
      set({ errorMessage: 'Unable to clear the corrupted save. Check browser storage.' });
    }
  },

  dismissRestoredNotice: () => set({ hasRestoredGame: false }),

  clearError: () => set({ errorMessage: null }),

  startRoundShuffle: () => {
    const current = get().game;
    if (!current) return;
    try {
      const next = beginShuffling(current);
      audioManager.playSfx('shuffle');
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save game progress. Check browser storage and retry.' });
        return;
      }
      set({ game: next, errorMessage: null });
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Unable to shuffle' });
    }
  },

  finishRoundShuffle: () => {
    const current = get().game;
    if (!current || current.currentPhase !== 'SHUFFLING') return;
    try {
      const next = completeShuffling(current);
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save game progress. Check browser storage and retry.' });
        return;
      }
      set({ game: next, errorMessage: null });
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Transition error' });
    }
  },

  confirmPlayerPrivacy: (playerId) => {
    const current = get().game;
    if (!current) return;
    const next = confirmPrivacyReady(current, playerId);
    audioManager.playSfx('click');
    if (!saveActiveGameState(next)) {
      set({ errorMessage: 'Unable to save game progress. Check browser storage and retry.' });
      return;
    }
    set({ game: next });
  },

  pickChit: (playerId, chitId) => {
    const current = get().game;
    if (!current) return;
    try {
      const next = selectChit(current, playerId, chitId);
      const actor = current.players.find((p) => p.id === playerId);
      audioManager.playSfx(actor?.playerType === 'human' ? 'unfold' : 'select');
      if (next.currentPhase === 'POLICE_ANNOUNCEMENT') {
        audioManager.playSfx('police');
      }
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save game progress. Check browser storage and retry.' });
        return;
      }
      set({ game: next, errorMessage: null });
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Invalid chit selection' });
    }
  },

  hideRevealAndAdvance: (playerId) => {
    const current = get().game;
    if (!current) return;
    try {
      const next = hidePrivateReveal(current, playerId);
      audioManager.playSfx('click');
      if (next.currentPhase === 'POLICE_ANNOUNCEMENT') {
        audioManager.playSfx('police');
      }
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save game progress. Check browser storage and retry.' });
        return;
      }
      set({ game: next, errorMessage: null });
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Unable to advance' });
    }
  },

  enterGuessingPhase: () => {
    const current = get().game;
    if (!current) return;
    try {
      const next = proceedToGuessing(current);
      audioManager.playSfx('click');
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save game progress. Check browser storage and retry.' });
        return;
      }
      set({ game: next, errorMessage: null });
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Unable to start guessing' });
    }
  },

  highlightSuspect: (suspectId) => {
    const current = get().game;
    if (!current) return;
    try {
      const next = selectSuspect(current, suspectId);
      audioManager.playSfx('select');
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save game progress. Check browser storage and retry.' });
        return;
      }
      set({ game: next, errorMessage: null });
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Invalid suspect' });
    }
  },

  submitPoliceGuess: (suspectIdOverride) => {
    const current = get().game;
    if (!current) return;
    try {
      const next = confirmPoliceGuess(current, suspectIdOverride);
      audioManager.playSfx('confirm');
      const round = next.activeRound;
      if (round && round.selectedSuspectId) {
        const thiefId = Object.entries(round.characterAssignments).find(
          ([, c]) => c === 'thief'
        )?.[0];
        const isCorrect = thiefId === round.selectedSuspectId;
        setTimeout(() => {
          audioManager.playSfx(isCorrect ? 'caught' : 'escaped');
        }, 280);
      }
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save game progress. Check browser storage and retry.' });
        return;
      }
      set({ game: next, errorMessage: null });
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Unable to confirm guess' });
    }
  },

  finalizeRoundScores: () => {
    const current = get().game;
    if (!current) return;
    try {
      const next = finalizeCurrentRound(current);
      audioManager.playSfx('score');
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save round scores. Check browser storage and retry.' });
        return;
      }
      set({ game: next, errorMessage: null });
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Unable to finalize round' });
    }
  },

  proceedNextRoundOrFinish: async () => {
    const current = get().game;
    if (!current) return;
    try {
      const next = advanceAfterRoundResults(current);
      if (next.currentPhase === 'GAME_COMPLETED') {
        const result = buildGameResult(next);
        audioManager.playSfx('victory');

        // Persist history, update linked profiles, and evaluate achievements
        const resultSaved = await saveGameResult(result);
        if (!resultSaved) {
          set({
            errorMessage: 'Game result could not be saved. Keep this page open and try again.',
          });
          return;
        }
        const [allProfiles, existingUnlocked, allGames] = await Promise.all([
          getAllProfiles(),
          getAllUnlockedAchievements(),
          getAllGameResults(),
        ]);

        const updatedProfiles = [...allProfiles];
        let profileSaveFailed = false;
        for (const player of result.players) {
          if (player.playerType === 'human' && player.profileId) {
            const idx = updatedProfiles.findIndex((p) => p.id === player.profileId);
            if (idx >= 0) {
              const updated = updateProfileFromGameResult(
                updatedProfiles[idx]!,
                result,
                player.id
              );
              updatedProfiles[idx] = updated;
              if (!(await saveProfile(updated))) profileSaveFailed = true;
            }
          }
        }

        const newlyUnlocked = evaluateAchievements({
          gameResult: result,
          existingUnlocked,
          allProfiles: updatedProfiles,
          totalGamesCompleted: allGames.length,
        });
        const achievementSaveFailed =
          !(await saveUnlockedAchievements(newlyUnlocked));
        const activeSaveCleared = clearActiveGameState();

        set({
          game: next,
          lastCompletedResult: result,
          newlyUnlockedAchievements: newlyUnlocked,
          errorMessage:
            !activeSaveCleared
              ? 'Game completed, but the active save could not be cleared.'
              : profileSaveFailed || achievementSaveFailed
                ? 'Game completed, but some profile or achievement data could not be saved.'
                : null,
        });
      } else {
        audioManager.playSfx('click');
        if (!saveActiveGameState(next)) {
          set({ errorMessage: 'Unable to save the next round. Check browser storage and retry.' });
          return;
        }
        set({ game: next, errorMessage: null });
      }
    } catch (err) {
      set({ errorMessage: err instanceof Error ? err.message : 'Unable to advance round' });
    }
  },

  pauseActiveGame: () => {
    const current = get().game;
    if (!current) return;
    try {
      const next = pauseGame(current);
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save pause state. Check browser storage and retry.' });
        return;
      }
      set({ game: next });
    } catch {
      // ignore
    }
  },

  resumeActiveGame: () => {
    const current = get().game;
    if (!current) return;
    try {
      const next = resumeGame(current);
      if (!saveActiveGameState(next)) {
        set({ errorMessage: 'Unable to save resumed state. Check browser storage and retry.' });
        return;
      }
      set({ game: next });
    } catch {
      // ignore
    }
  },
}));
