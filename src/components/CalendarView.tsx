import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import type { CalendarEntry, WorkoutLog } from '../types';
import { formatDateKey, formatDuration, getMonthGridDays } from '../utils/stats';

interface CalendarViewProps {
  calendar: Record<string, CalendarEntry>;
  logs: WorkoutLog[];
  streak: number;
  onUpdateDay: (dateKey: string, entry: CalendarEntry) => void;
  onDeleteLog: (logId: string) => void;
}

const MONTHS_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const WEEKDAYS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  calendar,
  logs,
  streak,
  onUpdateDay,
  onDeleteLog,
}) => {
  const today = useMemo(() => new Date(), []);
  const todayKey = formatDateKey(today);
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);
  const [noteDraft, setNoteDraft] = useState<string>(calendar[todayKey]?.note || '');
  const [savedNotice, setSavedNotice] = useState(false);

  const gridDays = useMemo(
    () => getMonthGridDays(cursor.year, cursor.month),
    [cursor.year, cursor.month]
  );

  const monthCompletedCount = useMemo(
    () => gridDays.filter((d) => d.inMonth && calendar[d.key]?.completed).length,
    [gridDays, calendar]
  );

  const daysInMonth = useMemo(
    () => new Date(cursor.year, cursor.month + 1, 0).getDate(),
    [cursor.year, cursor.month]
  );

  const logsForSelectedDay = useMemo(
    () => logs.filter((l) => l.date === selectedKey).sort((a, b) => b.timestamp - a.timestamp),
    [logs, selectedKey]
  );

  const handleSelectDay = (key: string) => {
    setSelectedKey(key);
    setNoteDraft(calendar[key]?.note || '');
    setSavedNotice(false);
  };

  const handlePrevMonth = () => {
    setCursor((c) => (c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }));
  };

  const handleNextMonth = () => {
    setCursor((c) => (c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }));
  };

  const selectedEntry = calendar[selectedKey];

  const handleToggleCompleted = () => {
    onUpdateDay(selectedKey, {
      ...selectedEntry,
      completed: !selectedEntry?.completed,
      note: noteDraft.trim() || undefined,
    });
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDay(selectedKey, {
      ...selectedEntry,
      completed: Boolean(selectedEntry?.completed),
      note: noteDraft.trim() || undefined,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const consistencyPct = Math.round((monthCompletedCount / daysInMonth) * 100);

  return (
    <div className="space-y-6 anim-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">Calendrier d’entraînement</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Validez vos jours de séance, consultez l’historique du jour et notez vos sensations.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm font-mono-num text-zinc-300">
          <span>
            {monthCompletedCount} / {daysInMonth} j ({consistencyPct}%)
          </span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="text-amber-400">
            Série : {streak} {streak > 1 ? 'jours' : 'jour'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <section className="lg:col-span-8 bg-[#111216] border border-zinc-800/80 rounded-2xl p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold text-white">
              {MONTHS_FR[cursor.month]} {cursor.year}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="inline-flex items-center justify-center min-h-[42px] min-w-[42px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 cursor-pointer"
                aria-label="Mois précédent"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCursor({ year: today.getFullYear(), month: today.getMonth() });
                  handleSelectDay(todayKey);
                }}
                className="min-h-[42px] px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer"
              >
                Aujourd’hui
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="inline-flex items-center justify-center min-h-[42px] min-w-[42px] rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 cursor-pointer"
                aria-label="Mois suivant"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
            {WEEKDAYS_FR.map((d) => (
              <div key={d} className="text-xs font-medium text-zinc-500 pb-2">
                {d}
              </div>
            ))}
            {gridDays.map(({ date, key, inMonth }) => {
              const entry = calendar[key];
              const isSelected = key === selectedKey;
              const isToday = key === todayKey;
              const done = Boolean(entry?.completed);
              const dayLogCount = logs.filter((l) => l.date === key).length;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectDay(key)}
                  aria-label={`${date.getDate()} ${MONTHS_FR[date.getMonth()]} ${done ? '— séance validée' : ''}`}
                  aria-pressed={isSelected}
                  className={`relative min-h-[46px] sm:min-h-[58px] rounded-xl border text-sm font-mono-num flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-red-500 bg-red-500/15 text-white'
                      : done
                      ? 'border-red-500/35 bg-red-950/30 text-white hover:bg-red-950/45'
                      : inMonth
                      ? 'border-zinc-800/70 bg-zinc-950/60 text-zinc-200 hover:bg-zinc-900'
                      : 'border-transparent bg-transparent text-zinc-600 hover:bg-zinc-900/40'
                  }`}
                >
                  <span className={isToday && !isSelected ? 'text-amber-400 font-bold' : ''}>
                    {date.getDate()}
                  </span>
                  {done && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-red-400">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      {dayLogCount > 1 ? dayLogCount : null}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected day detail panel */}
        <aside className="lg:col-span-4 bg-[#111216] border border-zinc-800/80 rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <p className="text-xs text-zinc-400">Jour sélectionné</p>
            <h3 className="font-display text-2xl font-semibold text-white font-mono-num mt-1">
              {selectedKey}
            </h3>
            {selectedEntry?.programName && logsForSelectedDay.length === 0 && (
              <p className="text-xs text-amber-400 mt-1">Dernière séance : {selectedEntry.programName}</p>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleCompleted}
            className={`w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              selectedEntry?.completed
                ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700'
                : 'bg-red-600 hover:bg-red-500 text-white'
            }`}
          >
            {selectedEntry?.completed ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                Retirer la validation
              </>
            ) : (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Valider cette journée
              </>
            )}
          </button>

          {/* Actual logged workouts for the selected day */}
          <div className="space-y-2.5 border-t border-zinc-800/80 pt-4">
            <p className="text-xs text-zinc-400">
              Séances enregistrées ({logsForSelectedDay.length})
            </p>
            {logsForSelectedDay.length === 0 ? (
              <p className="text-xs text-zinc-500">Aucune séance enregistrée à cette date.</p>
            ) : (
              <div className="space-y-2">
                {logsForSelectedDay.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-zinc-950 border border-zinc-800/80 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">{log.programName}</p>
                      <p className="font-mono-num text-[11px] text-zinc-400 mt-0.5">
                        {formatDuration(log.durationSeconds)} · {log.totalReps} reps · +{log.xpEarned} XP
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(log.id)}
                      aria-label={`Supprimer la séance ${log.programName}`}
                      className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg hover:bg-red-950/60 text-zinc-500 hover:text-red-300 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSaveNote} className="space-y-3 border-t border-zinc-800/80 pt-4">
            <label htmlFor="day-note" className="block text-xs text-zinc-400">
              Note de séance ou de récupération
            </label>
            <textarea
              id="day-note"
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Ex. Bonne énergie sur les squats sautés, étirements 10 min…"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-red-500/70 resize-none"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
            >
              {savedNotice ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : null}
              {savedNotice ? 'Note enregistrée' : 'Enregistrer la note'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
