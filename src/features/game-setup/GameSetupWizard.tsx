'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Minus,
  Play,
  Plus,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import {
  AVATAR_OPTIONS,
  COMPUTER_PERSONALITIES,
  DEFAULT_COMPUTER_NAMES,
} from '@/constants/avatars';
import {
  CHARACTER_ORDER,
  CHARACTERS,
  MAX_PARTICIPANTS,
  MAX_ROUNDS,
  MIN_MULTIPLAYER_HUMANS,
  MIN_PARTICIPANTS,
  MIN_ROUNDS,
  ROUND_QUICK_OPTIONS,
  STANDARD_SCORING_RULES,
} from '@/constants/characters';
import { THEME_LIST } from '@/constants/themes';
import {
  getActiveCharactersForCount,
  isMandatoryCharacter,
  sortCharactersCanonical,
  validateCharacterSelection,
} from '@/engine/character-engine';
import { getAllProfiles } from '@/services/storage/db';
import { useGameStore } from '@/stores/use-game-store';
import { useSettingsStore } from '@/stores/use-settings-store';
import type {
  CharacterId,
  ComputerPersonality,
  GameConfig,
  GameMode,
  Player,
  PlayerProfile,
} from '@/types/game';
import { generateId } from '@/utils/id';
import { sanitizeDisplayName } from '@/utils/sanitize';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

interface DraftPlayer {
  id: string;
  profileId: string | null;
  name: string;
  avatar: string;
  playerType: 'human' | 'computer';
  computerPersonality: ComputerPersonality;
}

function buildPlayersForCounts(
  mode: GameMode,
  humans: number,
  computers: number,
  existing: readonly DraftPlayer[] = []
): DraftPlayer[] {
  const existingHumans = existing.filter((p) => p.playerType === 'human');
  const existingBots = existing.filter((p) => p.playerType === 'computer');

  const result: DraftPlayer[] = [];
  for (let i = 0; i < humans; i++) {
    const prev = existingHumans[i];
    result.push({
      id: prev?.id ?? generateId(`h${i + 1}`),
      profileId: prev?.profileId ?? null,
      name: prev?.name ?? (mode === 'single' ? 'Player 1' : `Player ${i + 1}`),
      avatar: prev?.avatar ?? AVATAR_OPTIONS[i % 10]!.id,
      playerType: 'human',
      computerPersonality: 'calm',
    });
  }

  for (let i = 0; i < computers; i++) {
    const prev = existingBots[i];
    result.push({
      id: prev?.id ?? generateId(`b${i + 1}`),
      profileId: null,
      name: prev?.name ?? `${DEFAULT_COMPUTER_NAMES[i % DEFAULT_COMPUTER_NAMES.length]} (Bot)`,
      avatar: prev?.avatar ?? AVATAR_OPTIONS[(10 + (i % 2)) % AVATAR_OPTIONS.length]!.id,
      playerType: 'computer',
      computerPersonality:
        prev?.computerPersonality ??
        COMPUTER_PERSONALITIES[i % COMPUTER_PERSONALITIES.length]!,
    });
  }

  return result;
}

export function GameSetupWizard({ initialMode }: { initialMode: GameMode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const startNewGame = useGameStore((s) => s.startNewGame);

  const [step, setStep] = useState<number>(2);
  const [gameMode, setGameMode] = useState<GameMode>(
    initialMode === 'online' ? 'local' : initialMode
  );

  const defaultHumans =
    gameMode === 'single' ? 1 : Math.max(MIN_MULTIPLAYER_HUMANS, Math.min(4, settings.defaultParticipants));
  const defaultComputers =
    gameMode === 'single'
      ? Math.max(2, settings.defaultParticipants - 1)
      : gameMode === 'mixed'
        ? 1
        : 0;

  const [humanCount, setHumanCount] = useState<number>(defaultHumans);
  const [computerCount, setComputerCount] = useState<number>(
    Math.min(MAX_PARTICIPANTS - defaultHumans, defaultComputers)
  );

  const totalParticipants = humanCount + computerCount;

  const [players, setPlayers] = useState<DraftPlayer[]>(() =>
    buildPlayersForCounts(gameMode, defaultHumans, Math.min(MAX_PARTICIPANTS - defaultHumans, defaultComputers))
  );

  const [totalRounds, setTotalRounds] = useState<number>(
    Math.min(MAX_ROUNDS, Math.max(MIN_ROUNDS, settings.defaultRounds))
  );
  const [customCharMode, setCustomCharMode] = useState(false);
  const [activeCharacters, setActiveCharacters] = useState<CharacterId[]>(() =>
    getActiveCharactersForCount(totalParticipants)
  );
  const [guessingTimerSeconds, setGuessingTimerSeconds] = useState<number | null>(
    settings.defaultGuessingTimerSeconds
  );
  const [savedProfiles, setSavedProfiles] = useState<PlayerProfile[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    void getAllProfiles().then(setSavedProfiles);
  }, []);

  // Re-sync counts when gameMode changes
  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode === 'online') return;
    setGameMode(nextMode);
    let h = humanCount;
    let c = computerCount;
    if (nextMode === 'single') {
      h = 1;
      c = Math.max(2, Math.min(7, totalParticipants - 1));
    } else if (nextMode === 'local') {
      h = Math.max(MIN_MULTIPLAYER_HUMANS, Math.min(MAX_PARTICIPANTS, totalParticipants));
      c = 0;
    } else if (nextMode === 'mixed') {
      h = Math.max(MIN_MULTIPLAYER_HUMANS, Math.min(MAX_PARTICIPANTS - 1, humanCount));
      c = Math.max(1, Math.min(MAX_PARTICIPANTS - h, Math.max(1, computerCount)));
    }
    setHumanCount(h);
    setComputerCount(c);
    setPlayers((prev) => buildPlayersForCounts(nextMode, h, c, prev));
    if (!customCharMode) {
      setActiveCharacters(getActiveCharactersForCount(h + c));
    }
  };

  const handleCountChange = (nextH: number, nextC: number) => {
    const sum = nextH + nextC;
    if (sum < MIN_PARTICIPANTS || sum > MAX_PARTICIPANTS) return;
    if (gameMode === 'single' && (nextH !== 1 || nextC < 2)) return;
    if (gameMode === 'local' && (nextH < MIN_MULTIPLAYER_HUMANS || nextC !== 0)) return;
    if (gameMode === 'mixed' && (nextH < MIN_MULTIPLAYER_HUMANS || nextC < 1)) return;

    setHumanCount(nextH);
    setComputerCount(nextC);
    setPlayers((prev) => buildPlayersForCounts(gameMode, nextH, nextC, prev));
    if (!customCharMode) {
      setActiveCharacters(getActiveCharactersForCount(sum));
    }
  };

  const toggleCharacter = (charId: CharacterId) => {
    if (isMandatoryCharacter(charId)) return;
    setActiveCharacters((prev) => {
      const exists = prev.includes(charId);
      const next = exists ? prev.filter((c) => c !== charId) : [...prev, charId];
      return sortCharactersCanonical(next);
    });
  };

  const charValidation = useMemo(
    () => validateCharacterSelection(activeCharacters, totalParticipants),
    [activeCharacters, totalParticipants]
  );

  const validateNames = (): string | null => {
    const seen = new Set<string>();
    for (let i = 0; i < players.length; i++) {
      const cleaned = sanitizeDisplayName(players[i]!.name);
      if (!cleaned) {
        return `Player ${i + 1} needs a display name.`;
      }
      const lower = cleaned.toLowerCase();
      if (seen.has(lower)) {
        return t('setup.nameUniqueError');
      }
      seen.add(lower);
    }
    return null;
  };

  const handleNext = () => {
    setValidationError(null);
    if (step === 3) {
      const nameErr = validateNames();
      if (nameErr) {
        setValidationError(nameErr);
        return;
      }
    }
    if (step === 4) {
      if (totalRounds < MIN_ROUNDS || totalRounds > MAX_ROUNDS) {
        setValidationError('Rounds must be between 4 and 16.');
        return;
      }
      if (!charValidation.valid) {
        setValidationError(charValidation.error ?? 'Invalid character selection.');
        return;
      }
    }
    setStep((s) => Math.min(6, s + 1));
  };

  const handleStartGame = () => {
    const nameErr = validateNames();
    if (nameErr) {
      setValidationError(nameErr);
      setStep(3);
      return;
    }
    if (!charValidation.valid) {
      setValidationError(charValidation.error ?? 'Invalid character selection.');
      setStep(4);
      return;
    }

    const finalPlayers: Player[] = players.map((p) => ({
      id: p.id,
      profileId: p.profileId,
      name: sanitizeDisplayName(p.name),
      avatar: p.avatar,
      playerType: p.playerType,
      computerPersonality: p.playerType === 'computer' ? p.computerPersonality : undefined,
      totalScore: 0,
    }));

    const config: GameConfig = {
      gameId: generateId('game'),
      gameMode,
      humanPlayerCount: humanCount,
      computerPlayerCount: computerCount,
      totalParticipants,
      totalRounds,
      activeCharacterIds: sortCharactersCanonical(activeCharacters),
      theme: settings.theme,
      language: settings.language,
      guessingTimerSeconds,
      scoringRules: settings.customScoringRules ?? STANDARD_SCORING_RULES,
    };

    startNewGame(config, finalPlayers);
    router.push('/game');
  };

  const stepTitles = [
    t('setup.step1'),
    t('setup.step2'),
    t('setup.step3'),
    t('setup.step4'),
    t('setup.step5'),
    t('setup.step6'),
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('setup.title')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t('setup.stepOf', { step, total: 6 })} — {stepTitles[step - 1]}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                if (n <= step) setStep(n);
              }}
              aria-label={`Step ${n}: ${stepTitles[n - 1]}`}
              className={cn(
                'h-2.5 rounded-full transition-all',
                n === step
                  ? 'w-8 bg-primary'
                  : n < step
                    ? 'w-4 bg-emerald-500 cursor-pointer'
                    : 'w-4 bg-secondary'
              )}
            />
          ))}
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="mb-5 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Step Panel */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{stepTitles[step - 1]}</CardTitle>
            <CardDescription>
              {step === 1 && 'Choose between Single Player, Local Pass & Play, or Mixed Party.'}
              {step === 2 && 'Total participants must be between 3 and 8 players.'}
              {step === 3 && 'Customize display names, avatars, and bot personalities.'}
              {step === 4 && 'Configure 4 to 16 rounds and inspect active characters.'}
              {step === 5 && 'Pick your visual theme, audio preferences, and optional timer.'}
              {step === 6 && 'Verify your match setup before shuffling the first chits.'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Step 1: Game Mode */}
            {step === 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['single', 'local', 'mixed'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleModeChange(m)}
                    className={cn(
                      'rounded-2xl border-2 p-4 text-left transition-all min-h-[110px]',
                      gameMode === m
                        ? 'border-primary bg-primary/10 shadow-md'
                        : 'border-border hover:border-primary/40'
                    )}
                  >
                    <div className="font-bold text-base mb-1">{t(`modes.${m}.name`)}</div>
                    <p className="text-xs text-muted-foreground">{t(`modes.${m}.desc`)}</p>
                  </button>
                ))}
              </div>
            )}

            {/* Step 2: Participants */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Humans */}
                  <div className="rounded-2xl border border-border bg-secondary/30 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-bold text-sm">
                        <User className="h-4 w-4 text-primary" />
                        {t('setup.humanPlayers')}
                      </span>
                      <Badge variant="outline">
                        {gameMode === 'single' ? 'Fixed 1' : '3–8'}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={
                          gameMode === 'single' ||
                          humanCount <= MIN_MULTIPLAYER_HUMANS ||
                          totalParticipants <= MIN_PARTICIPANTS
                        }
                        onClick={() => handleCountChange(humanCount - 1, computerCount)}
                        aria-label="Decrease human players"
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="font-display text-3xl font-extrabold tabular-nums">
                        {humanCount}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={
                          gameMode === 'single' ||
                          totalParticipants >= MAX_PARTICIPANTS ||
                          (gameMode === 'mixed' && humanCount >= MAX_PARTICIPANTS - 1)
                        }
                        onClick={() => handleCountChange(humanCount + 1, computerCount)}
                        aria-label="Increase human players"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Computers */}
                  <div className="rounded-2xl border border-border bg-secondary/30 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-bold text-sm">
                        <Bot className="h-4 w-4 text-emerald-400" />
                        {t('setup.computerPlayers')}
                      </span>
                      <Badge variant="outline">
                        {gameMode === 'local'
                          ? '0'
                          : gameMode === 'single'
                            ? '2–7'
                            : '1–5'}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={
                          gameMode === 'local' ||
                          (gameMode === 'single' && computerCount <= 2) ||
                          (gameMode === 'mixed' && computerCount <= 1)
                        }
                        onClick={() => handleCountChange(humanCount, computerCount - 1)}
                        aria-label="Decrease computer players"
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="font-display text-3xl font-extrabold tabular-nums">
                        {computerCount}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={
                          gameMode === 'local' || totalParticipants >= MAX_PARTICIPANTS
                        }
                        onClick={() => handleCountChange(humanCount, computerCount + 1)}
                        aria-label="Increase computer players"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3">
                  <span className="flex items-center gap-2 text-sm font-bold">
                    <Users className="h-4 w-4 text-primary" />
                    {t('setup.totalParticipants')}
                  </span>
                  <span className="font-display text-2xl font-extrabold text-primary">
                    {totalParticipants} / {MAX_PARTICIPANTS}
                  </span>
                </div>
              </div>
            )}

            {/* Step 3: Players & Avatars */}
            {step === 3 && (
              <div className="space-y-3">
                {players.map((player, idx) => (
                  <div
                    key={player.id}
                    className="rounded-2xl border border-border bg-secondary/25 p-3.5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex items-center gap-3 flex-1">
                        <PlayerAvatar
                          avatarId={player.avatar}
                          name={player.name}
                          size="md"
                        />
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                              {player.playerType === 'human'
                                ? `${t('common.human')} ${idx + 1}`
                                : `${t('common.bot')}`}
                            </span>
                          </div>
                          <Input
                            value={player.name}
                            maxLength={24}
                            placeholder={t('setup.playerNamePlaceholder')}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPlayers((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, name: val } : item
                                )
                              );
                            }}
                          />
                        </div>
                      </div>

                      {player.playerType === 'human' && savedProfiles.length > 0 && (
                        <select
                          aria-label={`Select saved profile for player ${idx + 1}`}
                          value={player.profileId ?? ''}
                          onChange={(e) => {
                            const profId = e.target.value || null;
                            const prof = savedProfiles.find((p) => p.id === profId);
                            setPlayers((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      profileId: profId,
                                      name: prof ? prof.displayName : item.name,
                                      avatar: prof ? prof.avatar : item.avatar,
                                    }
                                  : item
                              )
                            );
                          }}
                          className="h-11 rounded-xl border border-input bg-background px-3 text-xs font-semibold"
                        >
                          <option value="">{t('setup.guestPlayer')}</option>
                          {savedProfiles.map((prof) => (
                            <option key={prof.id} value={prof.id}>
                              {prof.displayName}
                            </option>
                          ))}
                        </select>
                      )}

                      {player.playerType === 'computer' && (
                        <select
                          aria-label={`Select personality for ${player.name}`}
                          value={player.computerPersonality}
                          onChange={(e) => {
                            const personality = e.target.value as ComputerPersonality;
                            setPlayers((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, computerPersonality: personality }
                                  : item
                              )
                            );
                          }}
                          className="h-11 rounded-xl border border-input bg-background px-3 text-xs font-semibold capitalize"
                        >
                          {COMPUTER_PERSONALITIES.map((per) => (
                            <option key={per} value={per}>
                              {per}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Avatar picker */}
                    <div className="flex flex-wrap gap-1.5">
                      {AVATAR_OPTIONS.map((av) => (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() =>
                            setPlayers((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, avatar: av.id } : item
                              )
                            )
                          }
                          aria-label={`Choose avatar ${av.label}`}
                          className={cn(
                            'flex h-9 w-9 items-center justify-center rounded-full border text-base transition-transform',
                            player.avatar === av.id
                              ? 'border-primary ring-2 ring-primary scale-110'
                              : 'border-border/60 opacity-70 hover:opacity-100'
                          )}
                          style={{ backgroundColor: av.bgColor }}
                        >
                          {av.emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Step 4: Rounds & Characters */}
            {step === 4 && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{t('setup.roundsLabel')}</span>
                    <span className="font-display text-2xl font-extrabold text-primary">
                      {totalRounds}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {ROUND_QUICK_OPTIONS.map((r) => (
                      <Button
                        key={r}
                        type="button"
                        variant={totalRounds === r ? 'default' : 'outline'}
                        onClick={() => setTotalRounds(r)}
                      >
                        {r} Rounds
                      </Button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={totalRounds <= MIN_ROUNDS}
                      onClick={() => setTotalRounds((r) => Math.max(MIN_ROUNDS, r - 1))}
                      aria-label="Decrease rounds"
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <Slider
                      value={[totalRounds]}
                      min={MIN_ROUNDS}
                      max={MAX_ROUNDS}
                      step={1}
                      onValueChange={(vals) => {
                        if (vals[0] !== undefined) setTotalRounds(vals[0]);
                      }}
                      aria-label="Rounds slider"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={totalRounds >= MAX_ROUNDS}
                      onClick={() => setTotalRounds((r) => Math.min(MAX_ROUNDS, r + 1))}
                      aria-label="Increase rounds"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Characters */}
                <div className="space-y-3 border-t border-border pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-sm">{t('setup.activeCharacters')}</h4>
                      <p className="text-xs text-muted-foreground">
                        {t('setup.mandatoryNote')}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={customCharMode ? 'default' : 'outline'}
                      onClick={() => {
                        const nextCustom = !customCharMode;
                        setCustomCharMode(nextCustom);
                        if (!nextCustom) {
                          setActiveCharacters(getActiveCharactersForCount(totalParticipants));
                        }
                      }}
                    >
                      {customCharMode ? 'Reset Preset' : t('setup.customCharacterToggle')}
                    </Button>
                  </div>

                  {!charValidation.valid && (
                    <p className="text-xs font-semibold text-amber-400">
                      {t('setup.characterMismatch', {
                        count: totalParticipants,
                        selected: activeCharacters.length,
                      })}
                    </p>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {CHARACTER_ORDER.map((id) => {
                      const char = CHARACTERS[id];
                      const selected = activeCharacters.includes(id);
                      const mandatory = isMandatoryCharacter(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={!customCharMode || mandatory}
                          onClick={() => toggleCharacter(id)}
                          className={cn(
                            'relative flex flex-col items-center rounded-xl border p-2.5 text-center transition-all min-h-[82px]',
                            selected
                              ? 'border-primary bg-primary/10'
                              : 'border-border/60 opacity-45',
                            customCharMode && !mandatory ? 'cursor-pointer hover:opacity-100' : ''
                          )}
                        >
                          {mandatory && (
                            <Lock className="absolute right-2 top-2 h-3 w-3 text-muted-foreground" />
                          )}
                          {selected && !mandatory && (
                            <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-primary" />
                          )}
                          <span className="font-bold text-xs">{t(char.translationKey)}</span>
                          <span className="font-malayalam text-[11px] text-muted-foreground">
                            {char.malayalamName}
                          </span>
                          <span className="mt-1 text-[11px] font-semibold text-primary">
                            {char.scoringType === 'fixed'
                              ? `${char.basePoints} pts`
                              : '100 / 0'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Preferences */}
            {step === 5 && (
              <div className="space-y-6">
                <div className="space-y-2.5">
                  <h4 className="font-bold text-sm">{t('settings.theme')}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {THEME_LIST.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => updateSettings({ theme: theme.id })}
                        className={cn(
                          'flex items-center gap-3 rounded-xl border p-3 text-left transition-all',
                          settings.theme === theme.id
                            ? 'border-primary bg-primary/10'
                            : 'border-border hover:border-primary/40'
                        )}
                      >
                        <span
                          className="h-9 w-9 shrink-0 rounded-lg border border-white/20"
                          style={{ background: theme.previewGradient }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold">{t(theme.nameKey)}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            {t(theme.descriptionKey)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h4 className="font-bold text-sm">{t('setup.guessingTimer')}</h4>
                  <div className="flex flex-wrap gap-2">
                    {[null, 15, 30, 45, 60].map((sec) => (
                      <Button
                        key={String(sec)}
                        type="button"
                        size="sm"
                        variant={guessingTimerSeconds === sec ? 'default' : 'outline'}
                        onClick={() => setGuessingTimerSeconds(sec)}
                      >
                        {sec === null
                          ? t('setup.timerOff')
                          : t('setup.timerSeconds', { seconds: sec })}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Step 6: Review & Start */}
            {step === 6 && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-3">
                  <div className="flex items-center gap-2 font-bold text-primary">
                    <Sparkles className="h-4 w-4" />
                    <span>{t('setup.summary')}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <div className="text-muted-foreground">Mode</div>
                      <div className="font-bold capitalize">{gameMode}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Players</div>
                      <div className="font-bold">
                        {totalParticipants} ({humanCount}H / {computerCount}B)
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Rounds</div>
                      <div className="font-bold">{totalRounds}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Timer</div>
                      <div className="font-bold">
                        {guessingTimerSeconds ? `${guessingTimerSeconds}s` : 'Off'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 rounded-xl border border-border bg-secondary/40 p-2"
                    >
                      <PlayerAvatar avatarId={p.avatar} name={p.name} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{p.name}</div>
                        <div className="text-[10px] text-muted-foreground capitalize">
                          {p.playerType}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Footer Controls */}
            <div className="flex items-center justify-between border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={step <= 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>{t('setup.back')}</span>
              </Button>

              {step < 6 ? (
                <Button type="button" onClick={handleNext}>
                  <span>{t('setup.next')}</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button type="button" variant="emerald" size="lg" onClick={handleStartGame}>
                  <Play className="h-4 w-4" />
                  <span>{t('setup.startGame')}</span>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Live Summary Sidebar */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">{t('setup.summary')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Mode</span>
              <span className="font-bold">{t(`modes.${gameMode}.name`)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('setup.totalParticipants')}</span>
              <span className="font-bold">{totalParticipants}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Rounds</span>
              <span className="font-bold">{totalRounds}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('settings.theme')}</span>
              <span className="font-bold">{t(`themes.${settings.theme}.name`)}</span>
            </div>
            <div className="border-t border-border pt-3">
              <div className="mb-2 text-xs font-semibold text-muted-foreground">
                {t('setup.activeCharacters')} ({activeCharacters.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeCharacters.map((id) => (
                  <Badge key={id} variant="secondary" className="text-[11px]">
                    {t(CHARACTERS[id].translationKey)}
                  </Badge>
                ))}
              </div>
            </div>
            {step < 6 && (
              <Button
                type="button"
                variant="emerald"
                className="w-full mt-2"
                onClick={handleStartGame}
              >
                <Play className="h-4 w-4" />
                <span>{t('setup.startGame')}</span>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
