import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  SkipForward,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  COOLDOWN_SEQUENCE,
  STATE_CARDS,
  WARMUP_SEQUENCE,
  getExerciseById,
} from '../data/bakiData';
import type { Exercise, RunnerPhase, WorkoutLog, WorkoutProgram } from '../types';
import { playHalfway, playRep, playRest, playStart, playTick, playVictory } from '../utils/audio';
import { triggerHaptic, useWakeLock } from '../utils/device';
import {
  computeSessionXp,
  formatDateKey,
  formatDuration,
  getEffectiveExercise,
  getHalfwayExerciseIndex,
} from '../utils/stats';
import { ExerciseAnimator } from './ExerciseAnimator';
import { SafeImage } from './SafeImage';

interface SessionRunnerProps {
  program: WorkoutProgram;
  auraEnabled: boolean;
  onToggleAura: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onComplete: (log: WorkoutLog, prs: Array<{ exerciseId: string; value: number }>) => void;
  onClose: () => void;
}

export const SessionRunner: React.FC<SessionRunnerProps> = ({
  program,
  auraEnabled,
  onToggleAura,
  soundEnabled,
  onToggleSound,
  onComplete,
  onClose,
}) => {
  const exercises = useMemo(
    () =>
      program.exerciseIds
        .map((id) => {
          const base = getExerciseById(id);
          if (!base) return undefined;
          return getEffectiveExercise(base, program.exerciseSettings?.[id]);
        })
        .filter((e): e is Exercise => Boolean(e)),
    [program.exerciseIds, program.exerciseSettings]
  );

  const halfwayIdx = useMemo(
    () => getHalfwayExerciseIndex(exercises.length),
    [exercises.length]
  );

  const [includeWarmup, setIncludeWarmup] = useState(program.includeWarmup ?? true);
  const [includeCooldown, setIncludeCooldown] = useState(program.includeCooldown ?? true);
  const [phase, setPhase] = useState<RunnerPhase>({ kind: 'ready' });
  const [paused, setPaused] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalPhaseSeconds, setTotalPhaseSeconds] = useState(1);
  const [currentReps, setCurrentReps] = useState(0);
  const [guidedRepCount, setGuidedRepCount] = useState(0);
  const [halfwayBanner, setHalfwayBanner] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [accumulatedReps, setAccumulatedReps] = useState(0);
  const [completedExercisesCount, setCompletedExercisesCount] = useState(0);
  const [sessionSaved, setSessionSaved] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const halfwayShownRef = useRef(false);
  const workHalfwayFiredRef = useRef(false);
  const completedPrsRef = useRef<Map<string, number>>(new Map());
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Maintien de l'écran de l'iPhone 16 allumé pendant la séance active
  const wakeLockActive = useWakeLock(
    phase.kind !== 'ready' && phase.kind !== 'complete' && !paused
  );

  // Elapsed global session timer while active
  useEffect(() => {
    if (paused || phase.kind === 'ready' || phase.kind === 'complete') return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, phase.kind]);

  const enterPhase = useCallback((next: RunnerPhase) => {
    setPaused(false);
    setHalfwayBanner(null);
    workHalfwayFiredRef.current = false;
    setPhase(next);
    if (next.kind === 'warmup' || next.kind === 'cooldown') {
      setSecondsLeft(next.card.defaultSeconds);
      setTotalPhaseSeconds(Math.max(1, next.card.defaultSeconds));
      playStart(soundRef.current);
      triggerHaptic(20);
    } else if (next.kind === 'rest') {
      setSecondsLeft(next.seconds);
      setTotalPhaseSeconds(Math.max(1, next.seconds));
      playRest(soundRef.current);
      triggerHaptic([15, 40, 15]);
    } else if (next.kind === 'halfway') {
      setSecondsLeft(STATE_CARDS['keep-going'].defaultSeconds);
      setTotalPhaseSeconds(STATE_CARDS['keep-going'].defaultSeconds);
      playHalfway(soundRef.current);
      triggerHaptic([20, 40, 25]);
    } else if (next.kind === 'work') {
      setGuidedRepCount(0);
      if (next.exercise.type === 'reps') {
        setCurrentReps(next.exercise.defaultReps);
        setSecondsLeft(0);
        setTotalPhaseSeconds(1);
      } else {
        setCurrentReps(0);
        setSecondsLeft(next.exercise.defaultSeconds);
        setTotalPhaseSeconds(Math.max(1, next.exercise.defaultSeconds));
      }
      playStart(soundRef.current);
      triggerHaptic(25);
    } else if (next.kind === 'complete') {
      playVictory(soundRef.current);
      triggerHaptic([30, 50, 30, 50, 60]);
    }
  }, []);

  const startSession = useCallback(() => {
    if (exercises.length === 0) return;
    halfwayShownRef.current = false;
    completedPrsRef.current.clear();
    if (includeWarmup) {
      enterPhase({
        kind: 'warmup',
        card: WARMUP_SEQUENCE[0],
        index: 0,
        total: WARMUP_SEQUENCE.length,
      });
    } else {
      enterPhase({
        kind: 'work',
        exercise: exercises[0],
        exerciseIndex: 0,
        set: 1,
      });
    }
  }, [enterPhase, exercises, includeWarmup]);

  const advanceFromWork = useCallback(
    (ex: Exercise, exIndex: number, setNum: number) => {
      if (ex.type === 'reps') {
        const done = Math.max(0, currentReps);
        setAccumulatedReps((r) => r + done);
        const prev = completedPrsRef.current.get(ex.id) || 0;
        if (done > prev) completedPrsRef.current.set(ex.id, done);
      } else {
        const held = ex.defaultSeconds;
        setAccumulatedReps((r) => r + (ex.type === 'time' ? Math.round(held / 2) : 1));
        const prev = completedPrsRef.current.get(ex.id) || 0;
        if (held > prev) completedPrsRef.current.set(ex.id, held);
      }

      const hasMoreSets = setNum < ex.sets;
      const isLastExercise = exIndex >= exercises.length - 1;

      if (!hasMoreSets) {
        setCompletedExercisesCount((c) => Math.min(exercises.length, c + 1));
      }

      if (hasMoreSets) {
        enterPhase({
          kind: 'rest',
          nextLabel: `${ex.name} · Série ${setNum + 1}/${ex.sets}`,
          nextImage: ex.frameA,
          seconds: ex.restSeconds,
          nextTarget: () => ({
            kind: 'work',
            exercise: ex,
            exerciseIndex: exIndex,
            set: setNum + 1,
          }),
        });
        return;
      }

      if (!isLastExercise) {
        const nextEx = exercises[exIndex + 1];
        const nextWorkPhase: RunnerPhase = {
          kind: 'work',
          exercise: nextEx,
          exerciseIndex: exIndex + 1,
          set: 1,
        };

        if (halfwayIdx !== null && exIndex + 1 === halfwayIdx && !halfwayShownRef.current) {
          halfwayShownRef.current = true;
          enterPhase({
            kind: 'halfway',
            nextTarget: () => nextWorkPhase,
          });
          return;
        }

        enterPhase({
          kind: 'rest',
          nextLabel: `${nextEx.name} (${nextEx.targetText})`,
          nextImage: nextEx.frameA,
          seconds: ex.restSeconds,
          nextTarget: () => nextWorkPhase,
        });
        return;
      }

      if (includeCooldown) {
        enterPhase({
          kind: 'cooldown',
          card: COOLDOWN_SEQUENCE[0],
          index: 0,
          total: COOLDOWN_SEQUENCE.length,
        });
      } else {
        enterPhase({ kind: 'complete' });
      }
    },
    [currentReps, enterPhase, exercises, halfwayIdx, includeCooldown]
  );

  const handleAdvance = useCallback(() => {
    if (phase.kind === 'ready') {
      startSession();
    } else if (phase.kind === 'warmup') {
      if (phase.index + 1 < WARMUP_SEQUENCE.length) {
        enterPhase({
          kind: 'warmup',
          card: WARMUP_SEQUENCE[phase.index + 1],
          index: phase.index + 1,
          total: WARMUP_SEQUENCE.length,
        });
      } else {
        enterPhase({ kind: 'work', exercise: exercises[0], exerciseIndex: 0, set: 1 });
      }
    } else if (phase.kind === 'cooldown') {
      if (phase.index + 1 < COOLDOWN_SEQUENCE.length) {
        enterPhase({
          kind: 'cooldown',
          card: COOLDOWN_SEQUENCE[phase.index + 1],
          index: phase.index + 1,
          total: COOLDOWN_SEQUENCE.length,
        });
      } else {
        enterPhase({ kind: 'complete' });
      }
    } else if (phase.kind === 'rest' || phase.kind === 'halfway') {
      enterPhase(phase.nextTarget());
    } else if (phase.kind === 'work') {
      advanceFromWork(phase.exercise, phase.exerciseIndex, phase.set);
    }
  }, [advanceFromWork, enterPhase, exercises, phase, startSession]);

  // Countdown tick for timed phases + signal mi-temps (gainage latéral / efforts >= 20s)
  const isTimedPhase =
    phase.kind === 'warmup' ||
    phase.kind === 'cooldown' ||
    phase.kind === 'rest' ||
    phase.kind === 'halfway' ||
    (phase.kind === 'work' && phase.exercise.type !== 'reps');

  useEffect(() => {
    if (!isTimedPhase || paused || secondsLeft <= 0) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isTimedPhase, paused, secondsLeft]);

  // Countdown tick side effects for final 3 seconds
  useEffect(() => {
    if (!isTimedPhase || paused) return;
    if (secondsLeft > 0 && secondsLeft <= 3 && secondsLeft < totalPhaseSeconds) {
      playTick(soundRef.current);
      triggerHaptic(10);
    }
  }, [isTimedPhase, paused, secondsLeft, totalPhaseSeconds]);

  // Bip automatique à mi-temps sur les exercices chronométrés / unilatéraux
  useEffect(() => {
    if (phase.kind !== 'work' || phase.exercise.type === 'reps' || paused) return;
    if (totalPhaseSeconds < 20) return;
    const midpoint = Math.floor(totalPhaseSeconds / 2);
    if (!workHalfwayFiredRef.current && secondsLeft === midpoint && secondsLeft > 0) {
      workHalfwayFiredRef.current = true;
      const msg = phase.exercise.halfwayAlert
        ? phase.exercise.halfwayLabel || 'Change de côté !'
        : 'Mi-temps · garde la tension';
      setHalfwayBanner(msg);
      playHalfway(soundRef.current);
      triggerHaptic([30, 60, 30]);
    }
  }, [paused, phase, secondsLeft, totalPhaseSeconds]);

  // Trigger advance automatically when countdown hits 0
  useEffect(() => {
    if (!isTimedPhase || paused) return;
    if (secondsLeft === 0 && totalPhaseSeconds > 0) {
      const id = window.setTimeout(() => {
        handleAdvance();
      }, 150);
      return () => window.clearTimeout(id);
    }
  }, [handleAdvance, isTimedPhase, paused, secondsLeft, totalPhaseSeconds]);

  // Raccourcis clavier (Espace = Pause, Entrée = Valider, Flèche droite = Passer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmExit) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space' && phase.kind !== 'ready' && phase.kind !== 'complete') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.code === 'Enter' && phase.kind !== 'complete') {
        e.preventDefault();
        handleAdvance();
      } else if (e.code === 'ArrowRight' && (phase.kind === 'rest' || phase.kind === 'warmup' || phase.kind === 'cooldown' || phase.kind === 'halfway')) {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmExit, handleAdvance, phase.kind]);

  // Save completed workout once
  const finalXp = useMemo(
    () =>
      computeSessionXp(
        Math.max(1, completedExercisesCount),
        accumulatedReps,
        Math.max(30, elapsedSeconds)
      ),
    [accumulatedReps, completedExercisesCount, elapsedSeconds]
  );

  useEffect(() => {
    if (phase.kind !== 'complete' || sessionSaved) return;
    setSessionSaved(true);
    const todayKey = formatDateKey(new Date());
    const log: WorkoutLog = {
      id: `log-${Date.now()}`,
      programId: program.id,
      programName: program.name,
      date: todayKey,
      timestamp: Date.now(),
      durationSeconds: Math.max(30, elapsedSeconds),
      totalReps: accumulatedReps,
      exercisesCompleted: Math.max(1, completedExercisesCount),
      xpEarned: finalXp,
    };
    const prList = Array.from(completedPrsRef.current.entries()).map(([exerciseId, value]) => ({
      exerciseId,
      value,
    }));
    onComplete(log, prList);
  }, [
    accumulatedReps,
    completedExercisesCount,
    elapsedSeconds,
    finalXp,
    onComplete,
    phase.kind,
    program.id,
    program.name,
    sessionSaved,
  ]);

  const progressRatio =
    exercises.length > 0
      ? phase.kind === 'complete'
        ? 1
        : phase.kind === 'ready'
        ? 0
        : Math.min(1, completedExercisesCount / exercises.length)
      : 0;

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference * (1 - Math.max(0, Math.min(1, secondsLeft / Math.max(1, totalPhaseSeconds))));

  const handleRequestExit = () => {
    if (phase.kind === 'ready' || phase.kind === 'complete') {
      onClose();
    } else {
      setConfirmExit(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#09090b] text-zinc-100 overflow-y-auto"
      data-testid="session-runner"
      data-phase-kind={phase.kind}
    >
      {/* Runner Top Bar with iPhone 16 Dynamic Island safe-area */}
      <header className="sticky top-0 z-20 pt-safe bg-[#09090b]/95 border-b border-zinc-800/80 shrink-0">
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 h-14">
          <button
            type="button"
            onClick={handleRequestExit}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2 rounded-lg hover:bg-zinc-900 text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            Quitter
          </button>

          <div className="min-w-0 text-center">
            <p className="text-xs font-medium text-zinc-200 truncate max-w-[160px] sm:max-w-sm">
              {program.name}
            </p>
            {phase.kind !== 'ready' && (
              <p className="font-mono-num text-[11px] text-zinc-400">
                {formatDuration(elapsedSeconds)} · {completedExercisesCount}/{exercises.length}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {wakeLockActive && (
              <span
                title="Écran maintenu allumé"
                aria-label="Écran maintenu allumé"
                className="inline-flex items-center justify-center min-h-[38px] min-w-[30px] text-amber-400/90"
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            )}
            <button
              type="button"
              onClick={onToggleAura}
              className={`inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border transition-colors cursor-pointer ${
                auraEnabled
                  ? 'bg-red-500/15 border-red-500/40 text-red-400'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
              aria-label={auraEnabled ? 'Désactiver l’aura' : 'Activer l’aura'}
              aria-pressed={auraEnabled}
            >
              <Flame className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition-colors cursor-pointer"
              aria-label={soundEnabled ? 'Couper le son' : 'Activer le son'}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-zinc-500" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Progress Hairline */}
      <div className="w-full h-1 bg-zinc-900 shrink-0">
        <div
          className="h-full bg-gradient-to-r from-red-600 to-amber-500 transition-all duration-300"
          style={{ width: `${Math.round(progressRatio * 100)}%` }}
        />
      </div>

      {/* Main Centered Stage */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-[max(2rem,env(safe-area-inset-bottom,0px))] flex flex-col justify-center">
        {/* READY */}
        {phase.kind === 'ready' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center anim-fade-in">
            <div className="md:col-span-6">
              <div className="relative aspect-square overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
                <SafeImage
                  src={STATE_CARDS.ready.image}
                  alt={STATE_CARDS.ready.title}
                  loading="eager"
                  className="w-full h-full object-cover anim-hero-breathe"
                />
                {auraEnabled && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(239,68,68,0.3)]"
                  />
                )}
              </div>
            </div>
            <div className="md:col-span-6 space-y-5">
              <div>
                <p className="text-xs font-medium text-red-400">
                  {program.level} · {exercises.length}{' '}
                  {exercises.length > 1 ? 'stations' : 'station'} · ~{program.estimatedMinutes} min
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1.5">
                  {STATE_CARDS.ready.title}
                </h1>
                <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
                  {STATE_CARDS.ready.instructions}
                </p>
              </div>

              <div className="space-y-2.5 border-t border-zinc-800/80 pt-4">
                <label className="flex items-center justify-between gap-3 text-sm text-zinc-200 cursor-pointer min-h-[44px]">
                  <span>Échauffement guidé (mobilité & fentes)</span>
                  <input
                    type="checkbox"
                    checked={includeWarmup}
                    onChange={(e) => setIncludeWarmup(e.target.checked)}
                    className="w-4 h-4 accent-red-600"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 text-sm text-zinc-200 cursor-pointer min-h-[44px]">
                  <span>Retour au calme (étirements & seiza)</span>
                  <input
                    type="checkbox"
                    checked={includeCooldown}
                    onChange={(e) => setIncludeCooldown(e.target.checked)}
                    className="w-4 h-4 accent-red-600"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={startSession}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] px-6 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                Commencer la séance
              </button>
            </div>
          </div>
        )}

        {/* WARMUP / COOLDOWN / HALFWAY */}
        {(phase.kind === 'warmup' || phase.kind === 'cooldown' || phase.kind === 'halfway') &&
          (() => {
            const card = phase.kind === 'halfway' ? STATE_CARDS['keep-going'] : phase.card;
            return (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center anim-fade-in">
                <div className="md:col-span-6">
                  <div className="relative aspect-square overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
                    <SafeImage
                      src={card.image}
                      alt={card.title}
                      className="w-full h-full object-cover anim-frame-breathe"
                    />
                  </div>
                </div>

                <div className="md:col-span-6 space-y-6 text-center md:text-left">
                  <div>
                    <p className="text-xs font-medium text-amber-400">
                      {phase.kind === 'warmup'
                        ? `Échauffement ${phase.index + 1}/${phase.total}`
                        : phase.kind === 'cooldown'
                        ? `Retour au calme ${phase.index + 1}/${phase.total}`
                        : 'Point d’étape'}
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                      {card.title}
                    </h1>
                    <p className="text-sm text-zinc-400 mt-2 leading-relaxed">{card.instructions}</p>
                  </div>

                  {/* SVG Countdown Ring */}
                  <div className="flex items-center justify-center md:justify-start gap-5">
                    <div className="relative w-28 h-28 shrink-0">
                      <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
                        <circle cx="56" cy="56" r={ringRadius} fill="none" stroke="#27272a" strokeWidth="6" />
                        <circle
                          cx="56"
                          cy="56"
                          r={ringRadius}
                          fill="none"
                          stroke="#ef4444"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          className="transition-[stroke-dashoffset] duration-700 linear"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="font-mono-num text-3xl font-bold text-white">{secondsLeft}</span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setPaused((p) => !p)}
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-white cursor-pointer"
                      >
                        {paused ? <Play className="w-4 h-4 text-red-400" /> : <Pause className="w-4 h-4 text-red-400" />}
                        {paused ? 'Reprendre' : 'Pause'}
                      </button>
                      <button
                        type="button"
                        onClick={handleAdvance}
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        <SkipForward className="w-4 h-4" />
                        Passer
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

        {/* REST */}
        {phase.kind === 'rest' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center anim-fade-in">
            <div className="md:col-span-6">
              <div className="relative aspect-square overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
                <SafeImage
                  src={STATE_CARDS.rest.image}
                  alt={STATE_CARDS.rest.title}
                  className="w-full h-full object-cover anim-frame-breathe"
                />
              </div>
            </div>
            <div className="md:col-span-6 space-y-6">
              <div>
                <p className="text-xs font-medium text-zinc-400">Repos actif</p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                  {STATE_CARDS.rest.title}
                </h1>
                <p className="text-sm text-zinc-400 mt-2">{STATE_CARDS.rest.instructions}</p>
              </div>

              <div className="flex items-center gap-5">
                <div className="relative w-28 h-28 shrink-0">
                  <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
                    <circle cx="56" cy="56" r={ringRadius} fill="none" stroke="#27272a" strokeWidth="6" />
                    <circle
                      cx="56"
                      cy="56"
                      r={ringRadius}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-[stroke-dashoffset] duration-700 linear"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="font-mono-num text-3xl font-bold text-white">{secondsLeft}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSecondsLeft((s) => s + 15);
                      setTotalPhaseSeconds((t) => t + 15);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-100 cursor-pointer"
                  >
                    +15 secondes
                  </button>
                  <button
                    type="button"
                    onClick={handleAdvance}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                    Station suivante
                  </button>
                </div>
              </div>

              {/* Next exercise preview */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#111216] border border-zinc-800/80">
                <div className="w-20 h-14 rounded-lg overflow-hidden border border-zinc-800 bg-zinc-950 shrink-0">
                  <SafeImage src={phase.nextImage} alt={phase.nextLabel} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-zinc-400">À suivre</p>
                  <p className="text-sm font-medium text-white truncate">{phase.nextLabel}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WORK */}
        {phase.kind === 'work' && (
          <div className="space-y-5 anim-fade-in">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-red-400 font-mono-num">
                  Station {phase.exerciseIndex + 1}/{exercises.length} · Série {phase.set}/{phase.exercise.sets}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                  {phase.exercise.name}
                </h1>
              </div>
              <p className="text-xs text-zinc-400">{phase.exercise.targetText}</p>
            </div>

            {halfwayBanner && (
              <div
                role="status"
                aria-live="assertive"
                className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-4 py-2.5 text-sm font-semibold text-amber-300 text-center anim-fade-in"
              >
                {halfwayBanner}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8">
                <ExerciseAnimator
                  exercise={phase.exercise}
                  playing={!paused}
                  onTogglePlaying={() => setPaused((p) => !p)}
                  auraEnabled={auraEnabled}
                  showControls={true}
                  showPhaseBar={true}
                  onCycleComplete={(cycles) => {
                    if (phase.exercise.type === 'reps') {
                      setGuidedRepCount(cycles);
                      playRep(soundRef.current);
                    }
                  }}
                />
              </div>

              <div className="lg:col-span-4 bg-[#111216] border border-zinc-800/80 rounded-2xl p-5 space-y-5">
                {phase.exercise.type === 'reps' ? (
                  <>
                    <div className="text-center space-y-1">
                      <p className="text-xs text-zinc-400">Répétitions à valider</p>
                      <p className="font-mono-num text-5xl font-bold text-white">{currentReps}</p>
                      <p className="font-mono-num text-xs text-amber-400/90 pt-1">
                        Rythme guidé : {Math.min(guidedRepCount, currentReps)} / {currentReps}
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setCurrentReps((r) => Math.max(1, r - 1))}
                        className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 cursor-pointer"
                        aria-label="Retirer une répétition"
                      >
                        <Minus className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentReps((r) => r + 1)}
                        className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 cursor-pointer"
                        aria-label="Ajouter une répétition"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="relative w-32 h-32">
                      <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
                        <circle cx="56" cy="56" r={ringRadius} fill="none" stroke="#27272a" strokeWidth="6" />
                        <circle
                          cx="56"
                          cy="56"
                          r={ringRadius}
                          fill="none"
                          stroke={halfwayBanner ? '#f59e0b' : '#ef4444'}
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          className="transition-[stroke-dashoffset] duration-700 linear"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="font-mono-num text-4xl font-bold text-white">{secondsLeft}</span>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-400">
                      {phase.exercise.halfwayAlert
                        ? 'Bip de changement de côté à mi-temps'
                        : phase.exercise.type === 'hold'
                        ? 'Maintien statique'
                        : 'Cadence continue'}
                    </p>
                  </div>
                )}

                <p className="text-xs text-zinc-400 leading-relaxed border-t border-zinc-800/80 pt-4">
                  {phase.exercise.tips}
                </p>

                <button
                  type="button"
                  onClick={handleAdvance}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[50px] px-5 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  Valider la série
                </button>
              </div>
            </div>
          </div>
        )}

        {/* COMPLETE */}
        {phase.kind === 'complete' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center anim-fade-in">
            <div className="md:col-span-6">
              <div className="relative aspect-square overflow-hidden rounded-2xl border border-red-500/40 bg-zinc-950">
                <SafeImage
                  src={STATE_CARDS.complete.image}
                  alt={STATE_CARDS.complete.title}
                  className="w-full h-full object-cover anim-hero-breathe"
                />
                {auraEnabled && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 shadow-[inset_0_0_45px_rgba(239,68,68,0.45)] anim-aura"
                  />
                )}
              </div>
            </div>

            <div className="md:col-span-6 space-y-6">
              <div>
                <p className="text-xs font-medium text-amber-400">Journée validée au calendrier</p>
                <h1 className="font-display text-4xl font-bold text-white mt-1">
                  {STATE_CARDS.complete.title}
                </h1>
                <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
                  {STATE_CARDS.complete.instructions}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#111216] border border-zinc-800/80 p-3.5">
                  <p className="text-[11px] text-zinc-400">Durée</p>
                  <p className="font-mono-num text-xl font-bold text-white mt-1">
                    {formatDuration(elapsedSeconds)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#111216] border border-zinc-800/80 p-3.5">
                  <p className="text-[11px] text-zinc-400">Reps</p>
                  <p className="font-mono-num text-xl font-bold text-white mt-1">{accumulatedReps}</p>
                </div>
                <div className="rounded-xl bg-[#111216] border border-zinc-800/80 p-3.5">
                  <p className="text-[11px] text-zinc-400">Gain</p>
                  <p className="font-mono-num text-xl font-bold text-amber-400 mt-1">+{finalXp}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[50px] px-6 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white cursor-pointer"
              >
                Retour au tableau de bord
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Exit confirmation modal */}
      {confirmExit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmExit(false)}
        >
          <div
            className="w-full max-w-sm bg-[#111216] border border-zinc-800 rounded-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Quitter la séance ?</h2>
              <p className="text-sm text-zinc-400 mt-1.5">
                La progression de la séance en cours ne sera pas enregistrée.
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="min-h-[44px] px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                Continuer
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
              >
                Quitter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
