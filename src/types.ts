export type ExerciseCategory =
  | 'Haut du corps'
  | 'Jambes'
  | 'Abdos & Gainage'
  | 'Cardio'
  | 'Full Body';

export type ExerciseType = 'reps' | 'time' | 'hold';

export type MotionStyle =
  | 'press'
  | 'jump'
  | 'lunge'
  | 'plank-breathe'
  | 'alternate'
  | 'crunch'
  | 'twist'
  | 'crawl'
  | 'rise';

export interface Exercise {
  id: string;
  order: number;
  name: string;
  englishName: string;
  category: ExerciseCategory;
  type: ExerciseType;
  difficulty: 'Fondamental' | 'Intermédiaire' | 'Explosif';
  frameA: string;
  frameB: string;
  phaseALabel: string;
  phaseBLabel: string;
  motionStyle: MotionStyle;
  /** Durée d'une phase (A ou B) en ms — rythme fixe naturel, sans sélecteur de vitesse */
  cadenceMs: number;
  targetText: string;
  defaultReps: number;
  defaultSeconds: number;
  sets: number;
  restSeconds: number;
  muscleGroups: string[];
  instructions: string[];
  tips: string;
  prUnit: 'reps' | 'sec';
  halfwayAlert?: boolean;
  halfwayLabel?: string;
}

export interface ExerciseOverride {
  sets?: number;
  reps?: number;
  seconds?: number;
  restSeconds?: number;
}

export type StateCardId =
  | 'ready'
  | 'rest'
  | 'keep-going'
  | 'complete'
  | 'warmup-mobility'
  | 'warmup-stretch'
  | 'cooldown-stretch'
  | 'meditation';

export interface StateCard {
  id: StateCardId;
  title: string;
  subtitle: string;
  image: string;
  defaultSeconds: number;
  instructions: string;
}

export interface WorkoutProgram {
  id: string;
  name: string;
  description: string;
  coverImage: string;
  exerciseIds: string[];
  exerciseSettings?: Record<string, ExerciseOverride>;
  estimatedMinutes: number;
  level: 'Tous niveaux' | 'Intermédiaire' | 'Intense';
  isCustom?: boolean;
  includeWarmup?: boolean;
  includeCooldown?: boolean;
}

export interface WorkoutLog {
  id: string;
  programId: string;
  programName: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  durationSeconds: number;
  totalReps: number;
  exercisesCompleted: number;
  xpEarned: number;
}

export interface CalendarEntry {
  completed: boolean;
  note?: string;
  programName?: string;
}

export interface PersonalRecord {
  value: number;
  updatedAt: string; // YYYY-MM-DD
}

export interface PrHistoryPoint {
  date: string; // YYYY-MM-DD
  value: number;
}

export interface AppState {
  logs: WorkoutLog[];
  calendar: Record<string, CalendarEntry>;
  personalRecords: Record<string, PersonalRecord>;
  prHistory: Record<string, PrHistoryPoint[]>;
  customPrograms: WorkoutProgram[];
  auraEnabled: boolean;
  soundEnabled: boolean;
}

export type NavTab = 'dashboard' | 'exercises' | 'calendar' | 'progress';

export type RunnerPhase =
  | { kind: 'ready' }
  | { kind: 'warmup'; card: StateCard; index: number; total: number }
  | { kind: 'work'; exercise: Exercise; exerciseIndex: number; set: number }
  | { kind: 'rest'; nextLabel: string; nextImage: string; seconds: number; nextTarget: () => RunnerPhase }
  | { kind: 'halfway'; nextTarget: () => RunnerPhase }
  | { kind: 'cooldown'; card: StateCard; index: number; total: number }
  | { kind: 'complete' };
