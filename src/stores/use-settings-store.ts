'use client';

import { create } from 'zustand';
import i18n from '@/locales/i18n';
import { audioManager } from '@/services/audio/audio-manager';
import {
  DEFAULT_APP_SETTINGS,
  loadAppSettings,
  resetAppSettings,
  saveAppSettings,
} from '@/services/storage/local-storage';
import type { AppSettings, GameTheme, Language } from '@/types/game';

function applyDomPreferences(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', settings.theme);
  root.lang = settings.language;
  if (settings.reducedMotion) {
    root.classList.add('reduced-motion');
  } else {
    root.classList.remove('reduced-motion');
  }
}

interface SettingsStoreState {
  settings: AppSettings;
  hydrated: boolean;
  hydrate: () => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  setLanguage: (language: Language) => void;
  setTheme: (theme: GameTheme) => void;
  resetAllSettings: () => void;
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  settings: DEFAULT_APP_SETTINGS,
  hydrated: false,

  hydrate: () => {
    const loaded = loadAppSettings();
    applyDomPreferences(loaded);
    if (i18n.language !== loaded.language) {
      void i18n.changeLanguage(loaded.language);
    }
    audioManager.configure({
      soundEnabled: loaded.soundEnabled,
      musicEnabled: loaded.musicEnabled,
      sfxVolume: loaded.sfxVolume,
      musicVolume: loaded.musicVolume,
    });
    set({ settings: loaded, hydrated: true });
  },

  updateSettings: (partial) => {
    const next: AppSettings = { ...get().settings, ...partial };
    saveAppSettings(next);
    applyDomPreferences(next);
    if (partial.language && i18n.language !== partial.language) {
      void i18n.changeLanguage(partial.language);
    }
    audioManager.configure({
      soundEnabled: next.soundEnabled,
      musicEnabled: next.musicEnabled,
      sfxVolume: next.sfxVolume,
      musicVolume: next.musicVolume,
    });
    set({ settings: next });
  },

  setLanguage: (language) => {
    get().updateSettings({ language });
  },

  setTheme: (theme) => {
    get().updateSettings({ theme });
  },

  resetAllSettings: () => {
    const defaults = resetAppSettings();
    applyDomPreferences(defaults);
    if (i18n.language !== defaults.language) {
      void i18n.changeLanguage(defaults.language);
    }
    audioManager.configure({
      soundEnabled: defaults.soundEnabled,
      musicEnabled: defaults.musicEnabled,
      sfxVolume: defaults.sfxVolume,
      musicVolume: defaults.musicVolume,
    });
    set({ settings: defaults });
  },
}));
