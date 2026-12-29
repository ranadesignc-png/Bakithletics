import React from 'react';
import { ArrowRight, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { HERO_PORTRAIT_URL } from '../data/bakiData';
import type { WorkoutLog, WorkoutProgram } from '../types';
import { formatDuration, formatTotalMinutes, getLevelInfo } from '../utils/stats';
import { PWAInstallButton } from './PWAInstallButton';
import { SafeImage } from './SafeImage';

interface DashboardViewProps {
  programs: WorkoutProgram[];
  logs: WorkoutLog[];
  streak: number;
  onStartProgram: (program: WorkoutProgram) => void;
  onOpenBuilder: () => void;
  onEditProgram: (program: WorkoutProgram) => void;
  onDeleteCustomProgram: (id: string) => void;
  onBrowseExercises: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  programs,
  logs,
  streak,
  onStartProgram,
  onOpenBuilder,
  onEditProgram,
  onDeleteCustomProgram,
  onBrowseExercises,
}) => {
  const totalSessions = logs.length;
  const totalSeconds = logs.reduce((sum, l) => sum + l.durationSeconds, 0);
  const totalReps = logs.reduce((sum, l) => sum + l.totalReps, 0);
  const totalXp = logs.reduce((sum, l) => sum + l.xpEarned, 0);
  const levelInfo = getLevelInfo(totalXp);
  const primaryProgram = programs[0];
  const recentLogs = [...logs].sort((a, b) => b.timestamp - a.timestamp).slice(0, 4);

  return (
    <div className="space-y-10 anim-fade-in">
      {/* Hero Section — 2-column balanced split on desktop */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-[#111216] border border-zinc-800/80 rounded-2xl p-6 sm:p-8 lg:p-10">
          <div className="space-y-5">
            <p className="text-xs font-medium text-red-400 tracking-wide">
              Niveau {levelInfo.level} · {levelInfo.title} · {levelInfo.currentXp} XP
            </p>
            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[56px] leading-[1.03] tracking-tight text-white [text-wrap:balance]">
              Forgez chaque répétition au dojo.
            </h1>
            <p className="text-[15px] sm:text-base text-zinc-400 max-w-xl leading-relaxed">
              Vingt stations poids de corps animées à partir de vos propres planches découpées, guidées avec échauffement, mi-parcours, récupération et suivi de progression local.
            </p>

            {/* Compact unboxed highlights */}
            <div className="grid grid-cols-3 gap-4 border-t border-zinc-800/80 pt-5 max-w-lg">
              <div>
                <p className="font-mono-num text-lg font-semibold text-white">20</p>
                <p className="text-xs text-zinc-400 mt-0.5">Exercices animés</p>
              </div>
              <div>
                <p className="font-mono-num text-lg font-semibold text-white">8</p>
                <p className="text-xs text-zinc-400 mt-0.5">États de séance</p>
              </div>
              <div>
                <p className="font-mono-num text-lg font-semibold text-white">{programs.length}</p>
                <p className="text-xs text-zinc-400 mt-0.5">Programmes prêts</p>
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-5">
            {/* Level progress hairline */}
            <div className="max-w-md">
              <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                <span>Progression vers le niveau {levelInfo.level + 1}</span>
                <span className="font-mono-num text-zinc-200">{levelInfo.xpIntoLevel} / {levelInfo.xpForNextLevel} XP</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-red-600 to-amber-500 transition-all duration-300"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => primaryProgram && onStartProgram(primaryProgram)}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.99] text-sm font-semibold text-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                Démarrer le cycle
              </button>
              <button
                type="button"
                onClick={onBrowseExercises}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-sm font-medium text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voir les 20 exercices
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Hero Portrait */}
        <div className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-950 min-h-[320px] lg:max-h-[540px]">
          <SafeImage
            src={HERO_PORTRAIT_URL}
            alt="Combattant Baki en garde dans le dojo"
            loading="eager"
            className="w-full h-full object-cover object-top anim-hero-breathe"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#09090b]/90 via-[#09090b]/35 to-transparent"
          />
          <div className="pointer-events-none absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
            <div>
              <p className="font-display text-lg font-semibold text-white leading-tight">20 stations uniques</p>
              <p className="text-xs text-zinc-300 mt-0.5">48 vignettes découpées · hors-ligne</p>
            </div>
          </div>
        </div>
      </section>

      {/* Install card for iPhone 16 (hidden automatically when installed in standalone mode) */}
      <PWAInstallButton variant="card" />

      {/* 4-column full-width KPI strip below hero */}
      <section aria-label="Indicateurs d'entraînement" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111216] border border-zinc-800/80 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Séances validées</p>
          <p className="font-mono-num text-3xl font-bold text-white mt-2">{totalSessions}</p>
        </div>
        <div className="bg-[#111216] border border-zinc-800/80 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Série active</p>
          <p className="font-mono-num text-3xl font-bold text-white mt-2">
            {streak}{' '}
            <span className="font-sans text-base font-normal text-zinc-400">{streak > 1 ? 'jours' : 'jour'}</span>
          </p>
        </div>
        <div className="bg-[#111216] border border-zinc-800/80 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Temps total</p>
          <p className="font-mono-num text-3xl font-bold text-white mt-2">{formatTotalMinutes(totalSeconds)}</p>
        </div>
        <div className="bg-[#111216] border border-zinc-800/80 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Répétitions</p>
          <p className="font-mono-num text-3xl font-bold text-white mt-2">{totalReps}</p>
        </div>
      </section>

      {/* Programs Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-800/80 pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">Programmes guidés</h2>
            <p className="text-sm text-zinc-400 mt-1">Lancez, personnalisez ou créez vos propres circuits.</p>
          </div>
          <button
            type="button"
            onClick={onOpenBuilder}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-red-400" aria-hidden="true" />
            Créer un circuit
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {programs.map((program) => (
            <article
              key={program.id}
              className="group flex flex-col bg-[#111216] border border-zinc-800/80 hover:border-zinc-700 rounded-2xl overflow-hidden transition-colors"
            >
              <div className="relative aspect-[424/250] overflow-hidden bg-zinc-950">
                <SafeImage
                  src={program.coverImage}
                  alt={program.name}
                  className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#111216] to-transparent"
                />
              </div>

              <div className="flex flex-col flex-1 p-5 gap-4">
                <div className="space-y-1.5 flex-1">
                  <p className="text-xs text-zinc-400 flex flex-wrap items-center gap-1.5">
                    <span>{program.isCustom ? 'Perso' : program.level}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{program.exerciseIds.length} stations</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">~{program.estimatedMinutes} min</span>
                  </p>
                  <h3 className="font-display text-xl font-semibold text-white leading-snug">{program.name}</h3>
                  <p className="text-sm text-zinc-400 leading-relaxed line-clamp-2">{program.description}</p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onStartProgram(program)}
                    className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-zinc-800 hover:bg-red-600 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    Lancer
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditProgram(program)}
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition-colors cursor-pointer"
                    aria-label={
                      program.isCustom
                        ? `Modifier le circuit ${program.name}`
                        : `Personnaliser le programme ${program.name}`
                    }
                    title={program.isCustom ? 'Modifier ce circuit' : 'Dupliquer et personnaliser'}
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {program.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomProgram(program.id)}
                      className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg bg-zinc-900 hover:bg-red-950/60 border border-zinc-800 hover:border-red-500/40 text-zinc-400 hover:text-red-300 transition-colors cursor-pointer"
                      aria-label={`Supprimer le circuit ${program.name}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Recent history */}
      <section className="space-y-4">
        <div className="flex items-end justify-between border-b border-zinc-800/80 pb-3">
          <h2 className="font-display text-2xl font-semibold text-white">Dernières séances</h2>
        </div>

        {recentLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-[#111216]/60 px-6 py-8 text-center">
            <p className="text-sm text-zinc-300 font-medium">Aucune séance enregistrée pour le moment.</p>
            <p className="text-xs text-zinc-500 mt-1">Lancez un programme ci-dessus pour valider votre premier jour au dojo.</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/80 border border-zinc-800/80 rounded-xl bg-[#111216] overflow-hidden">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{log.programName}</p>
                  <p className="text-xs text-zinc-400 mt-0.5 font-mono-num">
                    {log.date} · {log.exercisesCompleted} stations · {log.totalReps} reps
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono-num shrink-0">
                  <span className="text-zinc-300">{formatDuration(log.durationSeconds)}</span>
                  <span className="text-amber-400">+{log.xpEarned} XP</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
