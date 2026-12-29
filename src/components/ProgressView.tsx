import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { EXERCISES } from '../data/bakiData';
import type { AppState, PersonalRecord, PrHistoryPoint, WorkoutLog } from '../types';
import { downloadBackupFile, parseAndValidateBackup } from '../utils/backup';
import { formatDuration, getLast7DaysVolume, getLevelInfo } from '../utils/stats';
import { PWAInstallButton } from './PWAInstallButton';
import { SafeImage } from './SafeImage';

interface ProgressViewProps {
  appState: AppState;
  logs: WorkoutLog[];
  personalRecords: Record<string, PersonalRecord>;
  prHistory: Record<string, PrHistoryPoint[]>;
  onSavePr: (exerciseId: string, value: number) => void;
  onDeleteLog: (logId: string) => void;
  onImportState: (nextState: AppState) => void;
  onResetAll: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  appState,
  logs,
  personalRecords,
  prHistory,
  onSavePr,
  onDeleteLog,
  onImportState,
  onResetAll,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftVal, setDraftVal] = useState('');
  const [selectedPrExId, setSelectedPrExId] = useState<string>('01-push-ups');
  const [confirmReset, setConfirmReset] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const totalXp = useMemo(() => logs.reduce((s, l) => s + l.xpEarned, 0), [logs]);
  const levelInfo = useMemo(() => getLevelInfo(totalXp), [totalXp]);
  const weekData = useMemo(() => getLast7DaysVolume(logs), [logs]);
  const maxMinutes = Math.max(10, ...weekData.map((d) => d.minutes));
  const totalWeekMinutes = weekData.reduce((s, d) => s + d.minutes, 0);
  const totalWeekReps = weekData.reduce((s, d) => s + d.reps, 0);
  const recentLogs = useMemo(
    () => [...logs].sort((a, b) => b.timestamp - a.timestamp).slice(0, 15),
    [logs]
  );

  const selectedExercise = EXERCISES.find((e) => e.id === selectedPrExId) || EXERCISES[0];
  const selectedSeries = useMemo(() => {
    const hist = prHistory[selectedExercise.id] || [];
    if (hist.length > 0) return hist;
    const cur = personalRecords[selectedExercise.id];
    if (cur) return [{ date: cur.updatedAt, value: cur.value }];
    return [];
  }, [personalRecords, prHistory, selectedExercise.id]);

  const handleStartEdit = (id: string) => {
    setEditingId(id);
    const cur = personalRecords[id]?.value;
    setDraftVal(cur ? String(cur) : '');
  };

  const handleCommitEdit = (id: string) => {
    const parsed = Number(draftVal);
    if (Number.isFinite(parsed) && parsed > 0) {
      onSavePr(id, Math.round(parsed));
      setSelectedPrExId(id);
    }
    setEditingId(null);
  };

  const handleExport = () => {
    downloadBackupFile(appState);
    setBackupMessage({ kind: 'ok', text: 'Sauvegarde JSON téléchargée.' });
    window.setTimeout(() => setBackupMessage(null), 2600);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseAndValidateBackup(text);
      if (!restored) {
        setBackupMessage({ kind: 'error', text: 'Fichier de sauvegarde invalide.' });
        return;
      }
      onImportState(restored);
      setBackupMessage({ kind: 'ok', text: 'Sauvegarde restaurée avec succès.' });
      window.setTimeout(() => setBackupMessage(null), 3000);
    } catch {
      setBackupMessage({ kind: 'error', text: 'Impossible de lire ce fichier.' });
    }
  };

  // Inline SVG coordinates for PR progression curve
  const prChartSvg = useMemo(() => {
    if (selectedSeries.length === 0) return null;
    const w = 420;
    const h = 120;
    const padX = 24;
    const padY = 18;
    const maxVal = Math.max(...selectedSeries.map((p) => p.value));
    const minVal = Math.min(...selectedSeries.map((p) => p.value));
    const range = Math.max(1, maxVal - minVal);
    const stepX =
      selectedSeries.length > 1 ? (w - padX * 2) / (selectedSeries.length - 1) : 0;

    const coords = selectedSeries.map((p, i) => {
      const x = selectedSeries.length > 1 ? padX + i * stepX : w / 2;
      const y =
        selectedSeries.length > 1
          ? h - padY - ((p.value - minVal) / range) * (h - padY * 2)
          : h / 2;
      return { ...p, x, y };
    });

    const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
    return { coords, polyline, w, h };
  }, [selectedSeries]);

  return (
    <div className="space-y-8 anim-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">Progrès & Records</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Volume des 7 derniers jours, courbe de records et sauvegarde locale pour votre iPhone 16.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3.5 rounded-lg bg-zinc-900 hover:bg-red-950/50 border border-zinc-800 hover:border-red-500/40 text-xs font-medium text-zinc-400 hover:text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Réinitialiser
        </button>
      </div>

      {/* Top Row: Rank & 7-day SVG Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-4 bg-[#111216] border border-zinc-800/80 rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs text-zinc-400">Rang actuel</p>
            <h2 className="font-display text-3xl font-bold text-white mt-1">{levelInfo.title}</h2>
            <p className="font-mono-num text-sm text-amber-400 mt-1">
              Niveau {levelInfo.level} · {levelInfo.currentXp} XP
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-zinc-400">
              <span>Prochain niveau</span>
              <span className="font-mono-num text-zinc-200">{levelInfo.progressPercent}%</span>
            </div>
            <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-red-600 to-amber-500 transition-all duration-300"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <p className="text-xs text-zinc-500 font-mono-num">
              {levelInfo.xpIntoLevel} / {levelInfo.xpForNextLevel} XP dans ce palier
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 bg-[#111216] border border-zinc-800/80 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">Minutes actives (7 derniers jours)</h2>
              <p className="text-xs text-zinc-400 mt-0.5 font-mono-num">
                Total semaine : {totalWeekMinutes} min · {totalWeekReps} répétitions
              </p>
            </div>
          </div>

          <div
            className="w-full h-48"
            role="img"
            aria-label={`Graphique des minutes d'entraînement sur les 7 derniers jours. Total : ${totalWeekMinutes} minutes.`}
          >
            <svg viewBox="0 0 420 150" className="w-full h-full overflow-visible">
              <line x1="0" y1="20" x2="420" y2="20" stroke="#27272a" strokeDasharray="3 3" strokeWidth="1" />
              <line x1="0" y1="70" x2="420" y2="70" stroke="#27272a" strokeDasharray="3 3" strokeWidth="1" />
              <line x1="0" y1="120" x2="420" y2="120" stroke="#3f3f46" strokeWidth="1" />

              {weekData.map((point, idx) => {
                const slot = 420 / 7;
                const barW = 30;
                const x = idx * slot + (slot - barW) / 2;
                const barH = point.minutes > 0 ? Math.max(8, Math.round((point.minutes / maxMinutes) * 96)) : 3;
                const y = 120 - barH;
                return (
                  <g key={point.dateKey}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={5}
                      fill={point.minutes > 0 ? '#ef4444' : '#27272a'}
                    />
                    {point.minutes > 0 && (
                      <text
                        x={x + barW / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fill="#e4e4e7"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {point.minutes}m
                      </text>
                    )}
                    <text
                      x={x + barW / 2}
                      y={140}
                      textAnchor="middle"
                      fill="#a1a1aa"
                      fontSize="11"
                      fontFamily="DM Sans, sans-serif"
                    >
                      {point.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* PR Progression Curve by Exercise */}
      <section className="bg-[#111216] border border-zinc-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">Évolution par exercice</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Sélectionnez une station pour visualiser la progression de vos records.
            </p>
          </div>
          <select
            value={selectedPrExId}
            onChange={(e) => setSelectedPrExId(e.target.value)}
            aria-label="Choisir l’exercice pour la courbe de records"
            className="min-h-[42px] px-3 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-red-500/70"
          >
            {EXERCISES.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {String(ex.order).padStart(2, '0')} · {ex.name}
              </option>
            ))}
          </select>
        </div>

        {!prChartSvg ? (
          <p className="text-xs text-zinc-500 py-6 text-center">
            Aucun record enregistré pour {selectedExercise.name} pour le moment.
          </p>
        ) : (
          <div className="w-full h-36">
            <svg viewBox={`0 0 ${prChartSvg.w} ${prChartSvg.h}`} className="w-full h-full overflow-visible">
              <line x1="16" y1="102" x2="404" y2="102" stroke="#27272a" strokeWidth="1" />
              {prChartSvg.coords.length > 1 && (
                <polyline
                  points={prChartSvg.polyline}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {prChartSvg.coords.map((pt, i) => (
                <g key={`${pt.date}-${i}`}>
                  <circle cx={pt.x} cy={pt.y} r="4.5" fill="#ef4444" stroke="#111216" strokeWidth="2" />
                  <text
                    x={pt.x}
                    y={pt.y - 10}
                    textAnchor="middle"
                    fill="#f4f4f5"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {pt.value}
                    {selectedExercise.prUnit === 'sec' ? 's' : ''}
                  </text>
                  <text
                    x={pt.x}
                    y="116"
                    textAnchor="middle"
                    fill="#71717a"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {pt.date.slice(5)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </section>

      {/* Sauvegarde & Installation iPhone 16 */}
      <section className="bg-[#111216] border border-zinc-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">Sauvegarde & iPhone 16</h2>
            <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
              Exportez vos séances, notes et records en fichier JSON pour ne jamais rien perdre en changeant d’appareil.
            </p>
          </div>
          <PWAInstallButton variant="inline" />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Exporter en JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Importer une sauvegarde
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Importer un fichier de sauvegarde JSON"
          />

          {backupMessage && (
            <span
              role="status"
              className={`text-xs font-medium ${
                backupMessage.kind === 'ok' ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {backupMessage.text}
            </span>
          )}
        </div>
      </section>

      {/* Personal Records table for all 20 exercises */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-white">Records personnels (20 stations)</h2>
        <div className="bg-[#111216] border border-zinc-800/80 rounded-2xl overflow-hidden">
          <div className="divide-y divide-zinc-800/80">
            {EXERCISES.map((ex) => {
              const pr = personalRecords[ex.id];
              const isEditing = editingId === ex.id;
              return (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-2.5 px-3.5 sm:px-4 py-3 hover:bg-zinc-900/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPrExId(ex.id)}
                    className="flex flex-1 items-center gap-2.5 sm:gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <div className="w-14 h-10 sm:w-16 sm:h-11 rounded-md overflow-hidden border border-zinc-800 bg-zinc-950 shrink-0">
                      <SafeImage src={ex.frameA} alt={ex.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        <span className="font-mono-num text-zinc-500 mr-1.5 sm:mr-2">{String(ex.order).padStart(2, '0')}</span>
                        {ex.name}
                      </p>
                      <p className="text-xs text-zinc-400 truncate">
                        {ex.category} · {ex.targetText}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    {isEditing ? (
                      <>
                        <input
                          type="number"
                          min={1}
                          max={9999}
                          value={draftVal}
                          onChange={(e) => setDraftVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCommitEdit(ex.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          aria-label={`Nouveau record pour ${ex.name}`}
                          autoFocus
                          className="w-20 min-h-[38px] px-2 rounded-lg bg-zinc-950 border border-red-500/60 font-mono-num text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCommitEdit(ex.id)}
                          className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-lg bg-red-600 hover:bg-red-500 text-white cursor-pointer"
                          aria-label={`Valider le record de ${ex.name}`}
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className={`font-mono-num text-sm ${pr ? 'text-amber-400 font-semibold' : 'text-zinc-500'}`}>
                          {pr ? `${pr.value} ${ex.prUnit}` : '—'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(ex.id)}
                          className="min-h-[38px] px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 transition-colors cursor-pointer"
                        >
                          {pr ? 'Modifier' : 'Définir'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Full History with delete */}
      {recentLogs.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-white">Historique des séances</h2>
          <div className="divide-y divide-zinc-800/80 border border-zinc-800/80 rounded-2xl bg-[#111216] overflow-hidden">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{log.programName}</p>
                  <p className="text-xs text-zinc-400 font-mono-num mt-0.5">
                    {log.date} · {log.exercisesCompleted} stations · {log.totalReps} reps
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="hidden sm:inline font-mono-num text-xs text-zinc-300">
                    {formatDuration(log.durationSeconds)}
                  </span>
                  <span className="font-mono-num text-xs text-amber-400">+{log.xpEarned} XP</span>
                  <button
                    type="button"
                    onClick={() => onDeleteLog(log.id)}
                    aria-label={`Supprimer la séance ${log.programName} du ${log.date}`}
                    className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-lg hover:bg-red-950/60 text-zinc-500 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* In-app Reset Confirmation Modal */}
      {confirmReset &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
            onClick={() => setConfirmReset(false)}
          >
            <div
              className="w-full max-w-md bg-[#111216] border border-zinc-800 rounded-2xl p-6 space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <h2 id="reset-dialog-title" className="font-display text-2xl font-bold text-white">
                  Réinitialiser le dojo ?
                </h2>
                <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
                  Cette action efface l’historique des séances, le calendrier, les records personnels et les circuits personnalisés enregistrés localement.
                </p>
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[44px] px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                  }}
                  className="min-h-[44px] px-4 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                >
                  Tout effacer
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
