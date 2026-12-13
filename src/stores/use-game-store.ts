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
  onlineTransport,
  type OnlinePlayerAction,
} from '@/services/multiplayer/online-service';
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
  applyOnlineGameState: (state: GameState, result?: GameResult | null) => void;
  handleOnlinePlayerAction: (fromPlayerId: string, action: OnlinePlayerAction) => void;
}

function persistOrSyncGame(next: GameState, result?: GameResult | null): boolean {
  if (next.config.gameMode === 'online') {
    if (onlineTransport.isHost()) {
      onlineTransport.syncGameState(next, result);
    }
    return true;
  }
  return saveActiveGameState(next);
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
      if (!persistOrSyncGame(nextGame)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) return;
    const freshConfig: GameConfig = {
      ...current.config,
      gameId: generateId('game'),
    };
    const freshPlayers = current.players.map((p) => ({ ...p, totalScore: 0 }));
    const restarted = createNewGame(freshConfig, freshPlayers);
    if (!persistOrSyncGame(restarted)) {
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
    const current = get().game;
    if (current?.config.gameMode === 'online') {
      void onlineTransport.leaveRoom();
      set({
        game: null,
        hasRestoredGame: false,
        errorMessage: null,
      });
      return;
    }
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) return;
    try {
      const next = beginShuffling(current);
      audioManager.playSfx('shuffle');
      if (!persistOrSyncGame(next)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) return;
    try {
      const next = completeShuffling(current);
      if (!persistOrSyncGame(next)) {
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
    if (!persistOrSyncGame(next)) {
      set({ errorMessage: 'Unable to save game progress. Check browser storage and retry.' });
      return;
    }
    set({ game: next });
  },

  pickChit: (playerId, chitId) => {
    const current = get().game;
    if (!current) return;
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) {
      void onlineTransport.sendAction({ type: 'PICK_CHIT', chitId }).catch((err) => {
        set({ errorMessage: err instanceof Error ? err.message : 'Unable to send pick' });
      });
      return;
    }
    try {
      const next = selectChit(current, playerId, chitId);
      const actor = current.players.find((p) => p.id === playerId);
      audioManager.playSfx(actor?.playerType === 'human' ? 'unfold' : 'select');
      if (next.currentPhase === 'POLICE_ANNOUNCEMENT') {
        audioManager.playSfx('police');
      }
      if (!persistOrSyncGame(next)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) {
      void onlineTransport.sendAction({ type: 'HIDE_REVEAL' }).catch((err) => {
        set({ errorMessage: err instanceof Error ? err.message : 'Unable to advance' });
      });
      return;
    }
    try {
      const next = hidePrivateReveal(current, playerId);
      audioManager.playSfx('click');
      if (next.currentPhase === 'POLICE_ANNOUNCEMENT') {
        audioManager.playSfx('police');
      }
      if (!persistOrSyncGame(next)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) {
      void onlineTransport.sendAction({ type: 'ENTER_GUESSING' }).catch((err) => {
        set({ errorMessage: err instanceof Error ? err.message : 'Unable to start guessing' });
      });
      return;
    }
    try {
      const next = proceedToGuessing(current);
      audioManager.playSfx('click');
      if (!persistOrSyncGame(next)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) {
      void onlineTransport.sendAction({ type: 'HIGHLIGHT_SUSPECT', suspectId }).catch((err) => {
        set({ errorMessage: err instanceof Error ? err.message : 'Unable to select suspect' });
      });
      return;
    }
    try {
      const next = selectSuspect(current, suspectId);
      audioManager.playSfx('select');
      if (!persistOrSyncGame(next)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) {
      void onlineTransport
        .sendAction({ type: 'SUBMIT_GUESS', suspectId: suspectIdOverride })
        .catch((err) => {
          set({ errorMessage: err instanceof Error ? err.message : 'Unable to submit guess' });
        });
      return;
    }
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
      if (!persistOrSyncGame(next)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) return;
    try {
      const next = finalizeCurrentRound(current);
      audioManager.playSfx('score');
      if (!persistOrSyncGame(next)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) return;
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
        const activeSaveCleared =
          next.config.gameMode === 'online' ? true : clearActiveGameState();

        persistOrSyncGame(next, result);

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
        if (!persistOrSyncGame(next)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) return;
    try {
      const next = pauseGame(current);
      if (!persistOrSyncGame(next)) {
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
    if (current.config.gameMode === 'online' && !onlineTransport.isHost()) return;
    try {
      const next = resumeGame(current);
      if (!persistOrSyncGame(next)) {
        set({ errorMessage: 'Unable to save resumed state. Check browser storage and retry.' });
        return;
      }
      set({ game: next });
    } catch {
      // ignore
    }
  },

  applyOnlineGameState: (nextState, result) => {
    const prev = get().game;
    const localId = onlineTransport.getLocalPlayerId();
    const justRevealedSelf =
      !prev?.activeRound?.characterAssignments[localId] &&
      Boolean(nextState.activeRound?.characterAssignments[localId]);

    if (justRevealedSelf && nextState.currentPhase === 'CHIT_SELECTION') {
      audioManager.playSfx('unfold');
    } else if (prev?.currentPhase !== nextState.currentPhase) {
      if (nextState.currentPhase === 'SHUFFLING') {
        audioManager.playSfx('shuffle');
      } else if (
        nextState.currentPhase === 'PRIVATE_REVEAL' &&
        nextState.activeRound?.activeRevealPlayerId === localId
      ) {
        audioManager.playSfx('unfold');
      } else if (nextState.currentPhase === 'POLICE_ANNOUNCEMENT') {
        audioManager.playSfx('police');
      } else if (nextState.currentPhase === 'CHARACTER_REVEAL' && nextState.activeRound) {
        const thiefId = Object.entries(nextState.activeRound.characterAssignments).find(
          ([, c]) => c === 'thief'
        )?.[0];
        const isCorrect = thiefId === nextState.activeRound.selectedSuspectId;
        audioManager.playSfx(isCorrect ? 'caught' : 'escaped');
      } else if (nextState.currentPhase === 'ROUND_RESULTS') {
        audioManager.playSfx('score');
      } else if (nextState.currentPhase === 'GAME_COMPLETED') {
        audioManager.playSfx('victory');
      }
    }

    if (nextState.currentPhase === 'GAME_COMPLETED' && result) {
      void saveGameResult(result);
    }

    set({
      game: nextState,
      lastCompletedResult: result ?? get().lastCompletedResult,
      hasRestoredGame: false,
      errorMessage: null,
    });
  },

  handleOnlinePlayerAction: (fromPlayerId, action) => {
    const current = get().game;
    if (!current || current.config.gameMode !== 'online' || !onlineTransport.isHost()) {
      return;
    }
    const round = current.activeRound;
    if (!round) return;

    switch (action.type) {
      case 'PICK_CHIT': {
        const chitAvailable = round.shuffledChits.some(
          (c) => c.chitId === action.chitId && c.selectedByPlayerId === null
        );
        if (
          current.currentPhase === 'CHIT_SELECTION' &&
          !round.characterAssignments[fromPlayerId] &&
          chitAvailable
        ) {
          get().pickChit(fromPlayerId, action.chitId);
        }
        return;
      }
      case 'HIDE_REVEAL':
        if (current.currentPhase === 'PRIVATE_REVEAL' && round.activeRevealPlayerId === fromPlayerId) {
          get().hideRevealAndAdvance(fromPlayerId);
        }
        return;
      case 'ENTER_GUESSING':
        if (
          current.currentPhase === 'POLICE_ANNOUNCEMENT' &&
          (round.policePlayerId === fromPlayerId ||
            fromPlayerId === onlineTransport.getCurrentRoom()?.hostPlayerId)
        ) {
          get().enterGuessingPhase();
        }
        return;
      case 'HIGHLIGHT_SUSPECT':
        if (current.currentPhase === 'GUESSING' && round.policePlayerId === fromPlayerId) {
          get().highlightSuspect(action.suspectId);
        }
        return;
      case 'SUBMIT_GUESS':
        if (current.currentPhase === 'GUESSING' && round.policePlayerId === fromPlayerId) {
          get().submitPoliceGuess(action.suspectId);
        }
        return;
    }
  },
}));
