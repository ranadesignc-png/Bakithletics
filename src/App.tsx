import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Dumbbell, Home, TrendingUp, Volume2, VolumeX } from 'lucide-react';
import { DEFAULT_PROGRAMS } from './data/bakiData';
import type { AppState, CalendarEntry, Exercise, NavTab, WorkoutLog, WorkoutProgram } from './types';
import { calculateStreak, formatDateKey, recordPrPoint } from './utils/stats';
import { BuilderModal } from './components/BuilderModal';
import { CalendarView } from './components/CalendarView';
import { DashboardView } from './components/DashboardView';
import { ExercisesView } from './components/ExercisesView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProgressView } from './components/ProgressView';
import { SessionRunner } from './components/SessionRunner';

const STORAGE_KEY = 'baki_dojo_v1';

const DEFAULT_STATE: AppState = {
  logs: [],
  calendar: {},
  personalRecords: {},
  prHistory: {},
  customPrograms: [],
  auraEnabled: true,
  soundEnabled: true,
};

function loadInitialState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      calendar: parsed.calendar && typeof parsed.calendar === 'object' ? parsed.calendar : {},
      personalRecords:
        parsed.personalRecords && typeof parsed.personalRecords === 'object'
          ? parsed.personalRecords
          : {},
      prHistory:
        parsed.prHistory && typeof parsed.prHistory === 'object' ? parsed.prHistory : {},
      customPrograms: Array.isArray(parsed.customPrograms) ? parsed.customPrograms : [],
      auraEnabled: typeof parsed.auraEnabled === 'boolean' ? parsed.auraEnabled : true,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Tableau de bord', shortLabel: 'Accueil', icon: Home },
  { id: 'exercises', label: 'Exercices', shortLabel: 'Exercices', icon: Dumbbell },
  { id: 'calendar', label: 'Calendrier', shortLabel: 'Calendrier', icon: CalendarDays },
  { id: 'progress', label: 'Progrès', shortLabel: 'Progrès', icon: TrendingUp },
];

export function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [activeProgram, setActiveProgram] = useState<WorkoutProgram | null>(null);
  const [builderState, setBuilderState] = useState<{ open: boolean; initial: WorkoutProgram | null }>({
    open: false,
    initial: null,
  });

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Support ?tab= convenience parameter
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (
      tabParam === 'exercises' ||
      tabParam === 'calendar' ||
      tabParam === 'progress' ||
      tabParam === 'dashboard'
    ) {
      setActiveTab(tabParam);
    }
  }, []);

  // Reset scroll to top when switching tabs
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  const allPrograms = useMemo(
    () => [...state.customPrograms, ...DEFAULT_PROGRAMS],
    [state.customPrograms]
  );

  const streak = useMemo(() => calculateStreak(state.calendar), [state.calendar]);

  const handleToggleAura = useCallback(() => {
    setState((prev) => ({ ...prev, auraEnabled: !prev.auraEnabled }));
  }, []);

  const handleToggleSound = useCallback(() => {
    setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const handleSavePr = useCallback((exerciseId: string, value: number) => {
    const todayKey = formatDateKey(new Date());
    setState((prev) => ({
      ...prev,
      personalRecords: {
        ...prev.personalRecords,
        [exerciseId]: { value, updatedAt: todayKey },
      },
      prHistory: {
        ...prev.prHistory,
        [exerciseId]: recordPrPoint(prev.prHistory[exerciseId], todayKey, value),
      },
    }));
  }, []);

  const handleUpdateDay = useCallback((dateKey: string, entry: CalendarEntry) => {
    setState((prev) => ({
      ...prev,
      calendar: {
        ...prev.calendar,
        [dateKey]: entry,
      },
    }));
  }, []);

  const handleDeleteLog = useCallback((logId: string) => {
    setState((prev) => ({
      ...prev,
      logs: prev.logs.filter((l) => l.id !== logId),
    }));
  }, []);

  const handleCompleteSession = useCallback(
    (log: WorkoutLog, prs: Array<{ exerciseId: string; value: number }>) => {
      setState((prev) => {
        const nextPrs = { ...prev.personalRecords };
        const nextHistory = { ...prev.prHistory };
        for (const item of prs) {
          const existing = nextPrs[item.exerciseId]?.value || 0;
          if (item.value > existing) {
            nextPrs[item.exerciseId] = { value: item.value, updatedAt: log.date };
            nextHistory[item.exerciseId] = recordPrPoint(
              nextHistory[item.exerciseId],
              log.date,
              item.value
            );
          }
        }
        return {
          ...prev,
          logs: [log, ...prev.logs],
          calendar: {
            ...prev.calendar,
            [log.date]: {
              ...prev.calendar[log.date],
              completed: true,
              programName: log.programName,
            },
          },
          personalRecords: nextPrs,
          prHistory: nextHistory,
        };
      });
    },
    []
  );

  const handleSaveCustomProgram = useCallback((program: WorkoutProgram) => {
    setState((prev) => {
      const exists = prev.customPrograms.some((p) => p.id === program.id);
      const customPrograms = exists
        ? prev.customPrograms.map((p) => (p.id === program.id ? program : p))
        : [program, ...prev.customPrograms];
      return { ...prev, customPrograms };
    });
    setBuilderState({ open: false, initial: null });
  }, []);

  const handleDeleteCustomProgram = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customPrograms: prev.customPrograms.filter((p) => p.id !== id),
    }));
  }, []);

  const handleImportState = useCallback((nextState: AppState) => {
    setState(nextState);
  }, []);

  const handleResetAll = useCallback(() => {
    setState(DEFAULT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const handleTrainSingleExercise = useCallback((exercise: Exercise) => {
    setActiveProgram({
      id: `single-${exercise.id}`,
      name: exercise.name,
      description: exercise.tips,
      coverImage: exercise.frameA,
      exerciseIds: [exercise.id],
      estimatedMinutes: 3,
      level: 'Tous niveaux',
      includeWarmup: false,
      includeCooldown: false,
    });
  }, []);

  const primaryQuickProgram = allPrograms[0];

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      {/* 3-zone Desktop Header / Compact Mobile Header with iPhone 16 Dynamic Island safe area */}
      <header className="sticky top-0 z-30 pt-safe bg-[#09090b]/95 border-b border-zinc-800/80">
        <div className="w-full max-w-7xl mx-auto h-14 md:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            BAKI DOJO
          </button>

          {/* Zone 2: Desktop single-line nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Navigation principale">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[21px] h-0.5 bg-red-500"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action (desktop) / sound toggle (mobile) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => primaryQuickProgram && setActiveProgram(primaryQuickProgram)}
              className="hidden md:inline-flex items-center justify-center min-h-[38px] px-4 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lancer le cycle
            </button>
            <button
              type="button"
              onClick={handleToggleSound}
              className="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-zinc-300 hover:bg-zinc-900 cursor-pointer"
              aria-label={state.soundEnabled ? 'Couper le son' : 'Activer le son'}
              aria-pressed={state.soundEnabled}
            >
              {state.soundEnabled ? (
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-5 h-5 text-zinc-500" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 md:py-10">
        {activeTab === 'dashboard' && (
          <DashboardView
            programs={allPrograms}
            logs={state.logs}
            streak={streak}
            onStartProgram={setActiveProgram}
            onOpenBuilder={() => setBuilderState({ open: true, initial: null })}
            onEditProgram={(program) => setBuilderState({ open: true, initial: program })}
            onDeleteCustomProgram={handleDeleteCustomProgram}
            onBrowseExercises={() => setActiveTab('exercises')}
          />
        )}

        {activeTab === 'exercises' && (
          <ExercisesView
            auraEnabled={state.auraEnabled}
            onToggleAura={handleToggleAura}
            personalRecords={state.personalRecords}
            onSavePr={handleSavePr}
            onTrainSingleExercise={handleTrainSingleExercise}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            calendar={state.calendar}
            logs={state.logs}
            streak={streak}
            onUpdateDay={handleUpdateDay}
            onDeleteLog={handleDeleteLog}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            appState={state}
            logs={state.logs}
            personalRecords={state.personalRecords}
            prHistory={state.prHistory}
            onSavePr={handleSavePr}
            onDeleteLog={handleDeleteLog}
            onImportState={handleImportState}
            onResetAll={handleResetAll}
          />
        )}
      </main>

      {/* Subtle Desktop Footer */}
      <footer className="hidden md:block border-t border-zinc-900 py-6">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between text-xs text-zinc-500">
          <span>Baki Dojo · Entraînement poids de corps</span>
          <button
            type="button"
            onClick={handleToggleSound}
            className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            {state.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {state.soundEnabled ? 'Sons activés' : 'Sons coupés'}
          </button>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar with iPhone 16 Home Indicator safe area */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 pb-safe bg-[#0d0e12]/95 border-t border-zinc-800/80"
      >
        <div className="h-16 grid grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-h-[48px] gap-1 transition-colors cursor-pointer ${
                  active ? 'text-red-400' : 'text-zinc-400'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-medium leading-none">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline status indicator */}
      <OfflineIndicator />

      {/* Modals & Session Runner */}
      {builderState.open && (
        <BuilderModal
          initialProgram={builderState.initial}
          onClose={() => setBuilderState({ open: false, initial: null })}
          onSave={handleSaveCustomProgram}
        />
      )}

      {activeProgram && (
        <SessionRunner
          program={activeProgram}
          auraEnabled={state.auraEnabled}
          onToggleAura={handleToggleAura}
          soundEnabled={state.soundEnabled}
          onToggleSound={handleToggleSound}
          onComplete={handleCompleteSession}
          onClose={() => setActiveProgram(null)}
        />
      )}
    </div>
  );
}

export default App;
