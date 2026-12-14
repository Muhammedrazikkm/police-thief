'use client';

import React, { useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/locales/i18n';
import { onlineTransport } from '@/services/multiplayer/online-service';
import {
  getActiveGameKey,
  refreshTabSession,
  registerTabSession,
} from '@/services/storage/local-storage';
import { useGameStore } from '@/stores/use-game-store';
import { useSettingsStore } from '@/stores/use-settings-store';
import { generateId } from '@/utils/id';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const settings = useSettingsStore((s) => s.settings);
  const hydrateGame = useGameStore((s) => s.hydrate);

  const [isOffline, setIsOffline] = useState(false);
  const [swUpdateReady, setSwUpdateReady] = useState(false);

  useEffect(() => {
    hydrateSettings();
    hydrateGame();

    const tabId = generateId('tab');
    registerTabSession(tabId);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === getActiveGameKey()) {
        hydrateGame();
      }
    };
    window.addEventListener('storage', handleStorage);
    const tabRefresh = window.setInterval(refreshTabSession, 3000);

    const updateOnlineStatus = () => {
      const offline = !navigator.onLine;
      setIsOffline(offline);
      if (!offline) {
        void onlineTransport.resumeConnection();
      }
    };
    updateOnlineStatus();
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void onlineTransport.resumeConnection();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (
                  newWorker.state === 'installed' &&
                  navigator.serviceWorker.controller
                ) {
                  setSwUpdateReady(true);
                }
              });
            }
          });
        })
        .catch(() => {
          // Service worker registration optional in unsupported contexts
        });
    }

    const unsubscribeOnline = onlineTransport.subscribeEvents((event) => {
      const store = useGameStore.getState();
      if (event.type === 'game_state') {
        store.applyOnlineGameState(event.state, event.result);
      } else if (event.type === 'player_action') {
        store.handleOnlinePlayerAction(event.fromPlayerId, event.action);
      } else if (event.type === 'sync_requested' && onlineTransport.isHost()) {
        if (store.game && store.game.config.gameMode === 'online') {
          onlineTransport.syncGameState(
            store.game,
            store.lastCompletedResult,
            event.playerId
          );
        }
      }
    });

    const savedRoom = onlineTransport.getSavedRoomSession();
    if (savedRoom && savedRoom.roomCode !== 'pending' && !onlineTransport.getCurrentRoom()) {
      void onlineTransport
        .joinRoom(savedRoom.roomCode, savedRoom.name, savedRoom.avatar)
        .catch(() => {
          // Room may have expired; ignore silent restore failure
        });
    }

    return () => {
      unsubscribeOnline();
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
      window.clearInterval(tabRefresh);
    };
  }, [hydrateSettings, hydrateGame]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    root.lang = settings.language;
    if (settings.reducedMotion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }
  }, [settings.theme, settings.language, settings.reducedMotion]);

  return (
    <I18nextProvider i18n={i18n}>
      <div
        data-theme={settings.theme}
        className="min-h-screen flex flex-col bg-background text-foreground transition-colors duration-200"
        suppressHydrationWarning
      >
        {isOffline && (
          <div
            role="status"
            className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-1.5 text-center text-xs font-medium text-amber-300"
          >
            {i18n.t('common.offlineBanner')}
          </div>
        )}
        {swUpdateReady && (
          <div className="bg-primary/15 border-b border-primary/30 px-4 py-1.5 text-center text-xs font-medium flex items-center justify-center gap-3">
            <span>A new version of Police &amp; Kallan is ready.</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="underline font-bold text-primary"
            >
              Update now
            </button>
          </div>
        )}
        {children}
      </div>
    </I18nextProvider>
  );
}
