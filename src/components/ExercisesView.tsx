import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Play, Search, X } from 'lucide-react';
import { CATEGORIES, EXERCISES } from '../data/bakiData';
import type { Exercise, ExerciseCategory, PersonalRecord } from '../types';
import { ExerciseAnimator } from './ExerciseAnimator';
import { SafeImage } from './SafeImage';

interface ExercisesViewProps {
  auraEnabled: boolean;
  onToggleAura: () => void;
  personalRecords: Record<string, PersonalRecord>;
  onSavePr: (exerciseId: string, value: number) => void;
  onTrainSingleExercise: (exercise: Exercise) => void;
}

export const ExercisesView: React.FC<ExercisesViewProps> = ({
  auraEnabled,
  onToggleAura,
  personalRecords,
  onSavePr,
  onTrainSingleExercise,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'Tous' | ExerciseCategory>('Tous');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [prDraft, setPrDraft] = useState('');
  const [prSaved, setPrSaved] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      const matchCat = category === 'Tous' || ex.category === category;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.englishName.toLowerCase().includes(q) ||
        ex.muscleGroups.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const openDetail = (ex: Exercise) => {
    setSelected(ex);
    const currentPr = personalRecords[ex.id]?.value;
    setPrDraft(currentPr ? String(currentPr) : '');
    setPrSaved(false);
  };

  useEffect(() => {
    if (!selected) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selected]);

  const handleSavePr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const parsed = Number(prDraft);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onSavePr(selected.id, Math.round(parsed));
    setPrSaved(true);
    window.setTimeout(() => setPrSaved(false), 1800);
  };

  return (
    <div className="space-y-6 anim-fade-in">
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">Les 20 exercices</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Chaque station possède ses deux poses découpées. Survolez ou ouvrez une carte pour lancer l’animation.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un exercice…"
            aria-label="Rechercher un exercice"
            className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-[#111216] border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-500/70"
          />
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Filtrer par catégorie">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-red-600 text-white'
                  : 'bg-[#111216] text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 border border-zinc-800/80'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Exercise Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#111216]/60 p-10 text-center">
          <p className="text-sm text-zinc-300">Aucun exercice ne correspond à votre recherche.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('Tous');
            }}
            className="mt-4 min-h-[40px] px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white cursor-pointer"
          >
            Afficher les 20 exercices
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((ex) => {
            const pr = personalRecords[ex.id];
            const isHovered = hoveredId === ex.id;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => openDetail(ex)}
                onMouseEnter={() => setHoveredId(ex.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === ex.id ? null : prev))}
                className="group text-left flex flex-col bg-[#111216] border border-zinc-800/80 hover:border-red-500/50 rounded-xl overflow-hidden transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                <div className="w-full p-2.5 pb-0">
                  {isHovered ? (
                    <ExerciseAnimator
                      exercise={ex}
                      playing={true}
                      auraEnabled={auraEnabled}
                      showControls={false}
                      showPhaseBar={true}
                      compact={true}
                    />
                  ) : (
                    <div className="relative aspect-[424/280] w-full overflow-hidden rounded-lg bg-zinc-950 border border-zinc-800/60">
                      <SafeImage
                        src={ex.frameA}
                        alt={ex.name}
                        className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-2.5 pt-6 pb-2 flex items-center justify-between"
                      >
                        <span className="font-mono-num text-[11px] font-medium text-zinc-200">
                          {String(ex.order).padStart(2, '0')}
                        </span>
                        <span className="text-[11px] text-zinc-300">{ex.targetText}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-3.5 pt-3 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white leading-snug group-hover:text-red-400 transition-colors">
                      {ex.name}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {ex.category} · {ex.difficulty}
                    </p>
                  </div>
                  {pr ? (
                    <p className="font-mono-num text-xs text-amber-400 pt-1">
                      Record : {pr.value} {ex.prUnit}
                    </p>
                  ) : (
                    <p className="text-xs text-zinc-500 pt-1">{ex.englishName}</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Detail Popup Modal (portaled to body so it always opens in the current viewport) */}
      {selected &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exercise-detail-title"
            onClick={() => setSelected(null)}
          >
            <div
              className="w-full sm:max-w-3xl max-h-[88dvh] overflow-y-auto bg-[#111216] border border-zinc-800 rounded-2xl p-5 sm:p-7 space-y-6 anim-fade-in shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-zinc-400">
                  Station <span className="font-mono-num">{String(selected.order).padStart(2, '0')}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {selected.category}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {selected.difficulty}
                </p>
                <h2 id="exercise-detail-title" className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                  {selected.name}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">{selected.muscleGroups.join(' · ')}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer shrink-0"
                aria-label="Fermer la fiche"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Live dual-frame animator (no speed selector) */}
            <ExerciseAnimator
              exercise={selected}
              auraEnabled={auraEnabled}
              onToggleAura={onToggleAura}
              showControls={true}
              showPhaseBar={true}
            />

            {/* Pose A / Pose B side-by-side breakdown */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="aspect-[424/280] overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950">
                  <SafeImage src={selected.frameA} alt={selected.phaseALabel} className="w-full h-full object-cover" />
                </div>
                <p className="text-xs text-zinc-300">
                  <span className="font-mono-num text-red-400 mr-1">1.</span>
                  {selected.phaseALabel}
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="aspect-[424/280] overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950">
                  <SafeImage src={selected.frameB} alt={selected.phaseBLabel} className="w-full h-full object-cover" />
                </div>
                <p className="text-xs text-zinc-300">
                  <span className="font-mono-num text-red-400 mr-1">2.</span>
                  {selected.phaseBLabel}
                </p>
              </div>
            </div>

            {/* Instructions & tip */}
            <div className="space-y-3 border-t border-zinc-800/80 pt-5">
              <h3 className="font-display text-lg font-semibold text-white">Exécution</h3>
              <ol className="space-y-2 text-sm text-zinc-300 leading-relaxed">
                {selected.instructions.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono-num text-xs text-red-400 mt-1 shrink-0">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-amber-300/90 pt-2">
                Conseil : {selected.tips}
              </p>
            </div>

            {/* PR Editor + Launch single exercise */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-zinc-800/80 pt-5">
              <form onSubmit={handleSavePr} className="flex items-end gap-2">
                <div>
                  <label htmlFor="pr-input" className="block text-xs text-zinc-400 mb-1.5">
                    Record personnel ({selected.prUnit})
                  </label>
                  <input
                    id="pr-input"
                    type="number"
                    min={1}
                    max={9999}
                    value={prDraft}
                    onChange={(e) => setPrDraft(e.target.value)}
                    placeholder={`Ex. ${selected.prUnit === 'sec' ? 60 : 25}`}
                    className="w-36 min-h-[42px] px-3 rounded-lg bg-zinc-950 border border-zinc-800 font-mono-num text-sm text-white focus:outline-none focus:border-red-500/70"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {prSaved ? <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" /> : null}
                  {prSaved ? 'Enregistré' : 'Sauvegarder'}
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  const target = selected;
                  setSelected(null);
                  onTrainSingleExercise(target);
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                S’entraîner dessus
              </button>
            </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
