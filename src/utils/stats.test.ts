import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateStreak,
  computeSessionXp,
  formatDateKey,
  formatDuration,
  formatTotalMinutes,
  getEffectiveExercise,
  getHalfwayExerciseIndex,
  getLast7DaysVolume,
  getLevelInfo,
  getMonthGridDays,
  recordPrPoint,
  reorderItems,
} from './stats';
import { parseAndValidateBackup, serializeBackup } from './backup';
import { EXERCISES } from '../data/bakiData';
import type { AppState, WorkoutLog } from '../types';

test('getLevelInfo computes level, rank title and progress percent accurately', () => {
  const start = getLevelInfo(0);
  assert.equal(start.level, 1);
  assert.equal(start.title, 'Initié du Dojo');
  assert.equal(start.progressPercent, 0);

  const mid = getLevelInfo(1250);
  assert.equal(mid.level, 3);
  assert.equal(mid.title, 'Disciple Résolu');
  assert.equal(mid.xpIntoLevel, 250);
  assert.equal(mid.progressPercent, 50);

  const clamped = getLevelInfo(-100);
  assert.equal(clamped.level, 1);
  assert.equal(clamped.currentXp, 0);
});

test('formatDateKey and formatDuration pad zeros cleanly', () => {
  assert.equal(formatDateKey(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatTotalMinutes(3900), '1 h 5 min');
  assert.equal(formatTotalMinutes(720), '12 min');
});

test('calculateStreak handles today, yesterday grace, gaps, and empty calendars', () => {
  const today = new Date(2026, 11, 29);
  assert.equal(calculateStreak({}, today), 0);

  assert.equal(
    calculateStreak(
      {
        '2026-12-29': { completed: true },
        '2026-12-28': { completed: true },
        '2026-12-27': { completed: true },
        '2026-12-25': { completed: true },
      },
      today
    ),
    3
  );

  // Grace period when today is not yet completed
  assert.equal(
    calculateStreak(
      {
        '2026-12-28': { completed: true },
        '2026-12-27': { completed: true },
      },
      today
    ),
    2
  );

  // Broken streak
  assert.equal(calculateStreak({ '2026-12-27': { completed: true } }, today), 0);
});

test('getLast7DaysVolume aggregates logs into 7 chronological buckets', () => {
  const today = new Date(2026, 11, 29);
  const logs: WorkoutLog[] = [
    {
      id: '1',
      programId: 'p1',
      programName: 'Test',
      date: '2026-12-29',
      timestamp: 1,
      durationSeconds: 600,
      totalReps: 100,
      exercisesCompleted: 4,
      xpEarned: 150,
    },
    {
      id: '2',
      programId: 'p1',
      programName: 'Test 2',
      date: '2026-12-29',
      timestamp: 2,
      durationSeconds: 300,
      totalReps: 50,
      exercisesCompleted: 2,
      xpEarned: 80,
    },
    {
      id: '3',
      programId: 'p2',
      programName: 'Old',
      date: '2026-12-25',
      timestamp: 3,
      durationSeconds: 1200,
      totalReps: 200,
      exercisesCompleted: 6,
      xpEarned: 250,
    },
  ];

  const points = getLast7DaysVolume(logs, today);
  assert.equal(points.length, 7);
  assert.equal(points[6].dateKey, '2026-12-29');
  assert.equal(points[6].sessions, 2);
  assert.equal(points[6].minutes, 15);
  assert.equal(points[6].reps, 150);
  assert.equal(points[2].dateKey, '2026-12-25');
  assert.equal(points[2].minutes, 20);
  assert.equal(points[5].sessions, 0);
});

test('getMonthGridDays aligns weeks starting Monday and fills full rows', () => {
  const days = getMonthGridDays(2026, 11); // December 2026
  assert.equal(days.length % 7, 0);
  assert.equal(days[0].date.getDay(), 1); // Monday
  assert.equal(days.filter((d) => d.inMonth).length, 31);
});

test('computeSessionXp and getHalfwayExerciseIndex return valid thresholds', () => {
  assert.ok(computeSessionXp(4, 60, 300) > 100);
  assert.equal(getHalfwayExerciseIndex(1), null);
  assert.equal(getHalfwayExerciseIndex(4), 2);
  assert.equal(getHalfwayExerciseIndex(20), 10);
});

test('getEffectiveExercise applies clamped custom overrides', () => {
  const pushups = EXERCISES[0];
  const modified = getEffectiveExercise(pushups, { sets: 4, reps: 25, restSeconds: 45 });
  assert.equal(modified.sets, 4);
  assert.equal(modified.defaultReps, 25);
  assert.equal(modified.restSeconds, 45);
  assert.equal(modified.targetText, '25 répétitions');

  const plank = EXERCISES[3];
  const modifiedPlank = getEffectiveExercise(plank, { seconds: 60, sets: 3 });
  assert.equal(modifiedPlank.defaultSeconds, 60);
  assert.equal(modifiedPlank.targetText, '60 secondes');
});

test('reorderItems moves elements cleanly and leaves invalid moves untouched', () => {
  assert.deepEqual(reorderItems(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(reorderItems(['a', 'b', 'c'], 2, 1), ['a', 'c', 'b']);
  assert.deepEqual(reorderItems(['a', 'b'], -1, 1), ['a', 'b']);
});

test('recordPrPoint appends, updates same-day max and sorts chronologically', () => {
  const p1 = recordPrPoint(undefined, '2026-12-20', 10);
  const p2 = recordPrPoint(p1, '2026-12-22', 14);
  const p3 = recordPrPoint(p2, '2026-12-22', 12); // lower same-day keeps 14
  const p4 = recordPrPoint(p3, '2026-12-22', 18); // higher same-day updates to 18
  const p5 = recordPrPoint(p4, '2026-12-18', 8);
  assert.deepEqual(p5, [
    { date: '2026-12-18', value: 8 },
    { date: '2026-12-20', value: 10 },
    { date: '2026-12-22', value: 18 },
  ]);
});

test('backup serialize and parse validate round-trip data safely', () => {
  const sampleState: AppState = {
    logs: [],
    calendar: { '2026-12-29': { completed: true, note: 'Super' } },
    personalRecords: { '01-push-ups': { value: 30, updatedAt: '2026-12-29' } },
    prHistory: { '01-push-ups': [{ date: '2026-12-29', value: 30 }] },
    customPrograms: [],
    auraEnabled: true,
    soundEnabled: false,
  };
  const json = serializeBackup(sampleState);
  const restored = parseAndValidateBackup(json);
  assert.ok(restored);
  assert.equal(restored.soundEnabled, false);
  assert.equal(restored.calendar['2026-12-29'].note, 'Super');
  assert.equal(restored.personalRecords['01-push-ups'].value, 30);
  assert.equal(parseAndValidateBackup('{"unrelated":true}'), null);
  assert.equal(parseAndValidateBackup('not json'), null);
});
