import React, { useEffect, useRef, useState } from 'react';
import { Flame, Pause, Play, RotateCcw } from 'lucide-react';
import type { Exercise, MotionStyle } from '../types';

interface ExerciseAnimatorProps {
  exercise: Exercise;
  playing?: boolean;
  onTogglePlaying?: () => void;
  auraEnabled?: boolean;
  onToggleAura?: () => void;
  showControls?: boolean;
  showPhaseBar?: boolean;
  onCycleComplete?: (cycleCount: number) => void;
  compact?: boolean;
  className?: string;
}

function getMotionClass(style: MotionStyle, phase: 0 | 1, active: boolean): string {
  if (!active) return '';
  switch (style) {
    case 'press':
      return phase === 0 ? 'anim-frame-press-a' : 'anim-frame-press-b';
    case 'jump':
      return phase === 0 ? 'anim-frame-squat-a' : 'anim-frame-jump-b';
    case 'lunge':
      return phase === 0 ? 'anim-frame-breathe' : 'anim-frame-squat-a';
    case 'plank-breathe':
      return 'anim-frame-breathe';
    case 'alternate':
      return phase === 0 ? 'anim-frame-alt-a' : 'anim-frame-alt-b';
    case 'crunch':
      return phase === 0 ? '' : 'anim-frame-crunch-b';
    case 'twist':
      return phase === 0 ? 'anim-frame-alt-a' : 'anim-frame-alt-b';
    case 'crawl':
      return phase === 0 ? 'anim-frame-alt-a' : 'anim-frame-alt-b';
    case 'rise':
      return phase === 0 ? '' : 'anim-frame-rise-b';
    default:
      return '';
  }
}

export const ExerciseAnimator: React.FC<ExerciseAnimatorProps> = ({
  exercise,
  playing: controlledPlaying,
  onTogglePlaying,
  auraEnabled = true,
  onToggleAura,
  showControls = true,
  showPhaseBar = true,
  onCycleComplete,
  compact = false,
  className = '',
}) => {
  const [internalPlaying, setInternalPlaying] = useState(true);
  const [phase, setPhase] = useState<0 | 1>(0);
  const [cycles, setCycles] = useState(0);
  const [failedA, setFailedA] = useState(false);
  const [failedB, setFailedB] = useState(false);
  const onCycleRef = useRef(onCycleComplete);
  const phaseRef = useRef<0 | 1>(0);
  const cyclesRef = useRef(0);

  useEffect(() => {
    onCycleRef.current = onCycleComplete;
  }, [onCycleComplete]);

  const isPlaying = controlledPlaying !== undefined ? controlledPlaying : internalPlaying;

  useEffect(() => {
    phaseRef.current = 0;
    cyclesRef.current = 0;
    setPhase(0);
    setCycles(0);
    setFailedA(false);
    setFailedB(false);
  }, [exercise.id]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      if (phaseRef.current === 1) {
        phaseRef.current = 0;
        const nextCycles = cyclesRef.current + 1;
        cyclesRef.current = nextCycles;
        setPhase(0);
        setCycles(nextCycles);
        onCycleRef.current?.(nextCycles);
      } else {
        phaseRef.current = 1;
        setPhase(1);
      }
    }, exercise.cadenceMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, exercise.cadenceMs, exercise.id]);

  const handleToggle = () => {
    if (onTogglePlaying) {
      onTogglePlaying();
    } else {
      setInternalPlaying((p) => !p);
    }
  };

  const handleRestart = () => {
    phaseRef.current = 0;
    cyclesRef.current = 0;
    setPhase(0);
    setCycles(0);
  };

  const phaseLabel = phase === 0 ? exercise.phaseALabel : exercise.phaseBLabel;
  const isIsometric = exercise.motionStyle === 'plank-breathe';

  return (
    <div className={`flex flex-col gap-3 ${className}`} data-testid="exercise-animator" data-phase={phase === 0 ? 'a' : 'b'} data-cycles={cycles}>
      <div className="relative w-full aspect-[424/280] overflow-hidden rounded-xl bg-zinc-950 border border-zinc-800/80 select-none">
        {auraEnabled && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 z-10 rounded-xl bg-[radial-gradient(ellipse_at_center,rgba(239,68,68,0.22)_0%,rgba(245,158,11,0.06)_45%,transparent_72%)] anim-aura"
          />
        )}

        {/* Frame A */}
        {!failedA && (
          <img
            src={exercise.frameA}
            alt={`${exercise.name} — ${exercise.phaseALabel}`}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setFailedA(true)}
            className={`absolute inset-0 w-full h-full object-cover object-center will-change-transform transition-opacity ${
              isIsometric ? 'duration-700' : 'duration-200'
            } ${phase === 0 ? 'opacity-100' : 'opacity-0'} ${getMotionClass(exercise.motionStyle, 0, isPlaying)}`}
          />
        )}

        {/* Frame B */}
        {!failedB && (
          <img
            src={exercise.frameB}
            alt={`${exercise.name} — ${exercise.phaseBLabel}`}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setFailedB(true)}
            className={`absolute inset-0 w-full h-full object-cover object-center will-change-transform transition-opacity ${
              isIsometric ? 'duration-700' : 'duration-200'
            } ${phase === 1 ? 'opacity-100' : 'opacity-0'} ${getMotionClass(exercise.motionStyle, 1, isPlaying)}`}
          />
        )}

        {(failedA && failedB) && (
          <div className="absolute inset-0 flex items-center justify-center bg-zinc-950 text-zinc-400 text-sm px-4 text-center">
            {exercise.name} — {phaseLabel}
          </div>
        )}

        {/* Aura rim inner highlight */}
        {auraEnabled && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 rounded-xl shadow-[inset_0_0_28px_rgba(239,68,68,0.28)]"
          />
        )}

        {/* Scrim & phase readout */}
        {showPhaseBar && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3.5 pt-8 pb-2.5 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">
                <span className="font-mono-num text-red-400 mr-1.5">{phase === 0 ? '1/2' : '2/2'}</span>
                {phaseLabel}
              </p>
            </div>
            {!compact && (
              <div className="shrink-0 flex items-center gap-2">
                <div className="flex items-center gap-1" aria-hidden="true">
                  <span
                    className={`h-1 rounded-full transition-all duration-200 ${
                      phase === 0 ? 'w-5 bg-red-500' : 'w-2 bg-white/35'
                    }`}
                  />
                  <span
                    className={`h-1 rounded-full transition-all duration-200 ${
                      phase === 1 ? 'w-5 bg-red-500' : 'w-2 bg-white/35'
                    }`}
                  />
                </div>
                <span className="font-mono-num text-xs text-zinc-200">
                  {cycles} {cycles > 1 ? 'cycles' : 'cycle'}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {showControls && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggle}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={isPlaying ? 'Mettre en pause l’animation' : 'Lire l’animation'}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 text-red-400" aria-hidden="true" /> : <Play className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />}
              {isPlaying ? 'Pause' : 'Lire'}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition-colors shrink-0 cursor-pointer"
              aria-label="Remettre le compteur de cycles à zéro"
              title="Remettre à zéro"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {onToggleAura && (
              <button
                type="button"
                onClick={onToggleAura}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  auraEnabled
                    ? 'bg-red-500/15 border-red-500/40 text-red-300 hover:bg-red-500/20'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
                }`}
                aria-pressed={auraEnabled}
              >
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                Aura
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
