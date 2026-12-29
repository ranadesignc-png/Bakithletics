import type { CalendarEntry, Exercise, ExerciseOverride, PrHistoryPoint, WorkoutLog } from '../types';

export interface LevelInfo {
  level: number;
  title: string;
  currentXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPercent: number;
}

const RANKS: Array<{ minLevel: number; title: string }> = [
  { minLevel: 1, title: 'Initié du Dojo' },
  { minLevel: 3, title: 'Disciple Résolu' },
  { minLevel: 5, title: 'Combattant de Rue' },
  { minLevel: 8, title: 'Maître de la Garde' },
  { minLevel: 12, title: 'Prodige souterrain' },
  { minLevel: 16, title: 'Champion de l’Arène' },
  { minLevel: 20, title: 'Sommet du Corps' },
];

export const XP_PER_LEVEL = 500;

export function getLevelInfo(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
  const xpIntoLevel = safeXp % XP_PER_LEVEL;
  const progressPercent = Math.min(100, Math.round((xpIntoLevel / XP_PER_LEVEL) * 100));

  let title = RANKS[0].title;
  for (const rank of RANKS) {
    if (level >= rank.minLevel) {
      title = rank.title;
    }
  }

  return {
    level,
    title,
    currentXp: safeXp,
    xpIntoLevel,
    xpForNextLevel: XP_PER_LEVEL,
    progressPercent,
  };
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatTotalMinutes(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const totalMins = Math.floor(safe / 60);
  if (totalMins < 60) return `${totalMins} min`;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

export function calculateStreak(
  calendar: Record<string, CalendarEntry>,
  today: Date = new Date()
): number {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todayKey = formatDateKey(start);

  const cursor = new Date(start);
  if (!calendar[todayKey]?.completed) {
    cursor.setDate(cursor.getDate() - 1);
    if (!calendar[formatDateKey(cursor)]?.completed) {
      return 0;
    }
  }

  let streak = 0;
  while (calendar[formatDateKey(cursor)]?.completed) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface DayVolumePoint {
  dateKey: string;
  label: string;
  sessions: number;
  minutes: number;
  reps: number;
}

const SHORT_DAYS_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export function getLast7DaysVolume(
  logs: WorkoutLog[],
  today: Date = new Date()
): DayVolumePoint[] {
  const points: DayVolumePoint[] = [];
  const byDate = new Map<string, { sessions: number; seconds: number; reps: number }>();

  for (const log of logs) {
    const existing = byDate.get(log.date) || { sessions: 0, seconds: 0, reps: 0 };
    existing.sessions += 1;
    existing.seconds += log.durationSeconds;
    existing.reps += log.totalReps;
    byDate.set(log.date, existing);
  }

  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = formatDateKey(d);
    const bucket = byDate.get(key) || { sessions: 0, seconds: 0, reps: 0 };
    points.push({
      dateKey: key,
      label: SHORT_DAYS_FR[d.getDay()],
      sessions: bucket.sessions,
      minutes: Math.round(bucket.seconds / 60),
      reps: bucket.reps,
    });
  }

  return points;
}

export function getMonthGridDays(year: number, monthIndex: number): Array<{ date: Date; key: string; inMonth: boolean }> {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Lundi = 0 ... Dimanche = 6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: Array<{ date: Date; key: string; inMonth: boolean }> = [];
  for (let i = 0; i < totalCells; i += 1) {
    const date = new Date(year, monthIndex, 1 - startOffset + i);
    cells.push({
      date,
      key: formatDateKey(date),
      inMonth: date.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function computeSessionXp(exercisesCompleted: number, totalReps: number, durationSeconds: number): number {
  const base = exercisesCompleted * 25;
  const repBonus = Math.round(totalReps * 0.6);
  const timeBonus = Math.round(durationSeconds / 20);
  return Math.max(20, base + repBonus + timeBonus);
}

export function getHalfwayExerciseIndex(totalExercises: number): number | null {
  if (totalExercises < 2) return null;
  return Math.floor(totalExercises / 2);
}

export function getEffectiveExercise(
  exercise: Exercise,
  override?: ExerciseOverride
): Exercise {
  if (!override) return exercise;
  const sets = override.sets && override.sets > 0 ? Math.min(10, Math.round(override.sets)) : exercise.sets;
  const defaultReps =
    override.reps && override.reps > 0 ? Math.min(500, Math.round(override.reps)) : exercise.defaultReps;
  const defaultSeconds =
    override.seconds && override.seconds > 0
      ? Math.min(600, Math.round(override.seconds))
      : exercise.defaultSeconds;
  const restSeconds =
    override.restSeconds !== undefined && override.restSeconds >= 0
      ? Math.min(300, Math.round(override.restSeconds))
      : exercise.restSeconds;

  const targetText =
    exercise.type === 'reps' ? `${defaultReps} répétitions` : `${defaultSeconds} secondes`;

  return {
    ...exercise,
    sets,
    defaultReps,
    defaultSeconds,
    restSeconds,
    targetText,
  };
}

export function reorderItems<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function recordPrPoint(
  history: PrHistoryPoint[] | undefined,
  date: string,
  value: number
): PrHistoryPoint[] {
  const safeList = Array.isArray(history) ? [...history] : [];
  const existingIdx = safeList.findIndex((p) => p.date === date);
  if (existingIdx >= 0) {
    if (value >= safeList[existingIdx].value) {
      safeList[existingIdx] = { date, value };
    }
    return safeList;
  }
  safeList.push({ date, value });
  return safeList.sort((a, b) => a.date.localeCompare(b.date)).slice(-20);
}
