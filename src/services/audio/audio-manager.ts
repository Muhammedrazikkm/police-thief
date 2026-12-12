import { Howl, Howler } from 'howler';

export type SoundEffectId =
  | 'shuffle'
  | 'unfold'
  | 'click'
  | 'select'
  | 'police'
  | 'confirm'
  | 'caught'
  | 'escaped'
  | 'score'
  | 'victory';

const SOUND_PATHS: Record<SoundEffectId, string> = {
  shuffle: '/sounds/shuffle.wav',
  unfold: '/sounds/unfold.wav',
  click: '/sounds/click.wav',
  select: '/sounds/select.wav',
  police: '/sounds/police.wav',
  confirm: '/sounds/confirm.wav',
  caught: '/sounds/caught.wav',
  escaped: '/sounds/escaped.wav',
  score: '/sounds/score.wav',
  victory: '/sounds/victory.wav',
};

const BGM_PATH = '/sounds/bgm.wav';

class AudioManager {
  private sfxCache = new Map<SoundEffectId, Howl>();
  private bgmHowl: Howl | null = null;
  private soundEnabled = true;
  private musicEnabled = false;
  private sfxVolume = 0.75;
  private musicVolume = 0.35;
  private failedSounds = new Set<string>();

  configure(options: {
    soundEnabled: boolean;
    musicEnabled: boolean;
    sfxVolume: number;
    musicVolume: number;
  }): void {
    this.soundEnabled = options.soundEnabled;
    this.musicEnabled = options.musicEnabled;
    this.sfxVolume = Math.max(0, Math.min(1, options.sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, options.musicVolume));

    if (typeof window === 'undefined') return;

    for (const howl of this.sfxCache.values()) {
      howl.volume(this.sfxVolume);
    }

    if (this.bgmHowl) {
      this.bgmHowl.volume(this.musicVolume);
      if (this.musicEnabled && !this.bgmHowl.playing()) {
        try {
          this.bgmHowl.play();
        } catch {
          // Autoplay blocked until user interaction
        }
      } else if (!this.musicEnabled && this.bgmHowl.playing()) {
        this.bgmHowl.pause();
      }
    } else if (this.musicEnabled) {
      this.startBgm();
    }
  }

  playSfx(id: SoundEffectId): void {
    if (!this.soundEnabled || typeof window === 'undefined') return;
    if (this.failedSounds.has(id)) return;

    try {
      let howl = this.sfxCache.get(id);
      if (!howl) {
        howl = new Howl({
          src: [SOUND_PATHS[id]],
          volume: this.sfxVolume,
          preload: true,
          onloaderror: () => {
            this.failedSounds.add(id);
          },
          onplayerror: () => {
            // Gracefully ignore autoplay or decode failures
          },
        });
        this.sfxCache.set(id, howl);
      }
      howl.volume(this.sfxVolume);
      howl.play();
    } catch {
      // Never let audio failure interrupt gameplay
    }
  }

  startBgm(): void {
    if (!this.musicEnabled || typeof window === 'undefined') return;
    if (this.failedSounds.has('bgm')) return;

    try {
      if (!this.bgmHowl) {
        this.bgmHowl = new Howl({
          src: [BGM_PATH],
          loop: true,
          volume: this.musicVolume,
          onloaderror: () => {
            this.failedSounds.add('bgm');
          },
          onplayerror: () => {
            // Will retry on next user gesture
          },
        });
      }
      if (!this.bgmHowl.playing()) {
        this.bgmHowl.volume(this.musicVolume);
        this.bgmHowl.play();
      }
    } catch {
      // ignore
    }
  }

  stopBgm(): void {
    if (this.bgmHowl && this.bgmHowl.playing()) {
      this.bgmHowl.stop();
    }
  }

  muteAll(muted: boolean): void {
    if (typeof window === 'undefined') return;
    Howler.mute(muted);
  }
}

export const audioManager = new AudioManager();
