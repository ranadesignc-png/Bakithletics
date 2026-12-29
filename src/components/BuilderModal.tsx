import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Trash2, X } from 'lucide-react';
import { EXERCISES, getExerciseById } from '../data/bakiData';
import type { ExerciseOverride, WorkoutProgram } from '../types';
import { getEffectiveExercise, reorderItems } from '../utils/stats';
import { SafeImage } from './SafeImage';

interface BuilderModalProps {
  initialProgram?: WorkoutProgram | null;
  onClose: () => void;
  onSave: (program: WorkoutProgram) => void;
}

export const BuilderModal: React.FC<BuilderModalProps> = ({
  initialProgram,
  onClose,
  onSave,
}) => {
  const isEditingExisting = Boolean(initialProgram?.isCustom);
  const [name, setName] = useState(
    initialProgram
      ? initialProgram.isCustom
        ? initialProgram.name
        : `${initialProgram.name} (Perso)`
      : ''
  );
  const [description, setDescription] = useState(initialProgram?.description || '');
  const [level, setLevel] = useState<WorkoutProgram['level']>(
    initialProgram?.level || 'Intermédiaire'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialProgram?.exerciseIds?.length
      ? [...initialProgram.exerciseIds]
      : ['01-push-ups', '08-air-squats', '04-plank-hold', '05-mountain-climbers']
  );
  const [settings, setSettings] = useState<Record<string, ExerciseOverride>>(
    initialProgram?.exerciseSettings ? { ...initialProgram.exerciseSettings } : {}
  );
  const [includeWarmup, setIncludeWarmup] = useState(initialProgram?.includeWarmup ?? true);
  const [includeCooldown, setIncludeCooldown] = useState(initialProgram?.includeCooldown ?? true);
  const [error, setError] = useState('');

  const toggleExercise = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setError('');
  };

  const moveExercise = (index: number, delta: -1 | 1) => {
    setSelectedIds((prev) => reorderItems(prev, index, index + delta));
  };

  const updateOverride = (id: string, patch: Partial<ExerciseOverride>) => {
    setSettings((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        ...patch,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Donnez un nom à votre circuit.');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Sélectionnez au moins un exercice.');
      return;
    }

    const cleanedSettings: Record<string, ExerciseOverride> = {};
    let totalSec = 0;
    for (const id of selectedIds) {
      const base = getExerciseById(id);
      if (!base) continue;
      if (settings[id]) cleanedSettings[id] = settings[id];
      const eff = getEffectiveExercise(base, settings[id]);
      const setWorkSec = eff.type === 'reps' ? eff.defaultReps * 2.5 : eff.defaultSeconds;
      totalSec += eff.sets * setWorkSec + eff.sets * eff.restSeconds;
    }
    if (includeWarmup) totalSec += 60;
    if (includeCooldown) totalSec += 70;

    const coverEx = getExerciseById(selectedIds[0]);
    const estimatedMinutes = Math.max(2, Math.round(totalSec / 60));

    const program: WorkoutProgram = {
      id: isEditingExisting && initialProgram ? initialProgram.id : `custom-${Date.now()}`,
      name: trimmed,
      description:
        description.trim() ||
        `${selectedIds.length} stations sélectionnées pour une séance sur mesure.`,
      coverImage: coverEx ? coverEx.frameB : EXERCISES[0].frameA,
      exerciseIds: selectedIds,
      exerciseSettings: cleanedSettings,
      estimatedMinutes,
      level,
      isCustom: true,
      includeWarmup,
      includeCooldown,
    };

    onSave(program);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="builder-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-3xl max-h-[94vh] flex flex-col bg-[#111216] border border-zinc-800 rounded-t-3xl sm:rounded-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-zinc-800/80 shrink-0">
          <div>
            <h2 id="builder-title" className="font-display text-2xl font-bold text-white">
              {isEditingExisting ? 'Modifier le circuit' : initialProgram ? 'Personnaliser le programme' : 'Nouveau circuit'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5 font-mono-num">
              {selectedIds.length} {selectedIds.length > 1 ? 'stations sélectionnées' : 'station sélectionnée'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
            aria-label="Fermer le créateur de circuit"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-6 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="circuit-name" className="block text-xs text-zinc-400 mb-1.5">
                Nom du circuit
              </label>
              <input
                id="circuit-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="Ex. Routine matinale dojo"
                className="w-full min-h-[44px] px-3 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500/70"
              />
            </div>

            <div>
              <label htmlFor="circuit-level" className="block text-xs text-zinc-400 mb-1.5">
                Intensité
              </label>
              <select
                id="circuit-level"
                value={level}
                onChange={(e) => setLevel(e.target.value as WorkoutProgram['level'])}
                className="w-full min-h-[44px] px-3 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-red-500/70"
              >
                <option value="Tous niveaux">Tous niveaux</option>
                <option value="Intermédiaire">Intermédiaire</option>
                <option value="Intense">Intense</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="circuit-desc" className="block text-xs text-zinc-400 mb-1.5">
              Description (optionnel)
            </label>
            <input
              id="circuit-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex. Enchaînement court avant de démarrer la journée"
              className="w-full min-h-[44px] px-3 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-500/70"
            />
          </div>

          {/* Warmup / Cooldown toggles */}
          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer min-h-[42px]">
              <input
                type="checkbox"
                checked={includeWarmup}
                onChange={(e) => setIncludeWarmup(e.target.checked)}
                className="w-4 h-4 accent-red-600 rounded"
              />
              Inclure l’échauffement
            </label>
            <label className="inline-flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer min-h-[42px]">
              <input
                type="checkbox"
                checked={includeCooldown}
                onChange={(e) => setIncludeCooldown(e.target.checked)}
                className="w-4 h-4 accent-red-600 rounded"
              />
              Inclure le retour au calme
            </label>
          </div>

          {/* Ordered selected stations with per-exercise tuning */}
          {selectedIds.length > 0 && (
            <div className="space-y-3 border-t border-zinc-800/80 pt-5">
              <p className="text-xs font-medium text-zinc-300">
                Ordre et réglages par station
              </p>
              <div className="space-y-2.5">
                {selectedIds.map((id, idx) => {
                  const base = getExerciseById(id);
                  if (!base) return null;
                  const eff = getEffectiveExercise(base, settings[id]);
                  return (
                    <div
                      key={id}
                      className="rounded-xl bg-zinc-950 border border-zinc-800/80 p-3 space-y-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-num text-xs text-red-400 w-5 shrink-0 text-center">
                          {idx + 1}
                        </span>
                        <div className="w-12 h-8 rounded overflow-hidden border border-zinc-800 shrink-0">
                          <SafeImage src={base.frameA} alt={base.name} className="w-full h-full object-cover" />
                        </div>
                        <p className="text-sm font-medium text-white truncate flex-1">{base.name}</p>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveExercise(idx, -1)}
                            aria-label={`Monter ${base.name}`}
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 border border-zinc-800 text-zinc-300 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedIds.length - 1}
                            onClick={() => moveExercise(idx, 1)}
                            aria-label={`Descendre ${base.name}`}
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 border border-zinc-800 text-zinc-300 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleExercise(id)}
                            aria-label={`Retirer ${base.name}`}
                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg bg-zinc-900 hover:bg-red-950/60 border border-zinc-800 text-zinc-400 hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {/* Tuning controls */}
                      <div className="grid grid-cols-3 gap-2">
                        <label className="text-[11px] text-zinc-400 space-y-1">
                          <span>Séries</span>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={eff.sets}
                            onChange={(e) =>
                              updateOverride(id, { sets: Math.max(1, Number(e.target.value) || 1) })
                            }
                            className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#111216] border border-zinc-800 font-mono-num text-xs text-white focus:outline-none focus:border-red-500/70"
                          />
                        </label>
                        {base.type === 'reps' ? (
                          <label className="text-[11px] text-zinc-400 space-y-1">
                            <span>Reps</span>
                            <input
                              type="number"
                              min={1}
                              max={300}
                              value={eff.defaultReps}
                              onChange={(e) =>
                                updateOverride(id, { reps: Math.max(1, Number(e.target.value) || 1) })
                              }
                              className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#111216] border border-zinc-800 font-mono-num text-xs text-white focus:outline-none focus:border-red-500/70"
                            />
                          </label>
                        ) : (
                          <label className="text-[11px] text-zinc-400 space-y-1">
                            <span>Secondes</span>
                            <input
                              type="number"
                              min={5}
                              max={600}
                              step={5}
                              value={eff.defaultSeconds}
                              onChange={(e) =>
                                updateOverride(id, {
                                  seconds: Math.max(5, Number(e.target.value) || 5),
                                })
                              }
                              className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#111216] border border-zinc-800 font-mono-num text-xs text-white focus:outline-none focus:border-red-500/70"
                            />
                          </label>
                        )}
                        <label className="text-[11px] text-zinc-400 space-y-1">
                          <span>Repos (s)</span>
                          <input
                            type="number"
                            min={0}
                            max={300}
                            step={5}
                            value={eff.restSeconds}
                            onChange={(e) =>
                              updateOverride(id, {
                                restSeconds: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#111216] border border-zinc-800 font-mono-num text-xs text-white focus:outline-none focus:border-red-500/70"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Exercise Picker */}
          <div className="space-y-3 border-t border-zinc-800/80 pt-5">
            <p className="text-xs text-zinc-400">Ajouter ou retirer des stations parmi les 20 exercices</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EXERCISES.map((ex) => {
                const picked = selectedIds.includes(ex.id);
                const orderNum = picked ? selectedIds.indexOf(ex.id) + 1 : null;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => toggleExercise(ex.id)}
                    aria-pressed={picked}
                    className={`flex items-center gap-3 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      picked
                        ? 'bg-red-500/12 border-red-500/60 text-white'
                        : 'bg-zinc-950/70 border-zinc-800/80 text-zinc-300 hover:bg-zinc-900'
                    }`}
                  >
                    <div className="w-16 h-11 rounded-md overflow-hidden border border-zinc-800 bg-zinc-950 shrink-0">
                      <SafeImage src={ex.frameA} alt={ex.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{ex.name}</p>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {ex.category} · {ex.targetText}
                      </p>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-mono-num ${
                        picked ? 'bg-red-600 text-white' : 'border border-zinc-700 text-transparent'
                      }`}
                    >
                      {picked ? orderNum ?? <Check className="w-3.5 h-3.5" /> : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-5 sm:px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] border-t border-zinc-800/80 bg-[#0d0e12] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-sm font-medium text-zinc-200 cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-6 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white cursor-pointer"
          >
            {isEditingExisting ? 'Mettre à jour' : 'Enregistrer le circuit'}
          </button>
        </div>
      </form>
    </div>
  );
};
