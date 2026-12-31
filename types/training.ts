// types/training.ts
export type RaceDistance = '5K' | '10K' | 'HM' | 'FM';

export interface UserTrainingInput {
  distance: RaceDistance;
  targetTimeMinutes: number; // Contoh: 25 untuk sub-25 5K
  weeks: number;             // Contoh: 8 minggu
  startDate: string;         // Format: YYYY-MM-DD
  currentWeeklyKm: number;   // Jarak mingguan saat ini
  daysPerWeek: number;       // 3, 4, atau 5 hari latihan
}

export interface PaceZones {
  easy: string;      // Contoh: "6:15 - 6:45 /km"
  tempo: string;     // Contoh: "5:05 - 5:15 /km"
  interval: string;  // Contoh: "4:30 - 4:45 /km"
  racePace: string;  // Contoh: "5:00 /km"
}

export interface Workout {
  date: string;      // Format: YYYY-MM-DD
  dayName: string;   // Senin, Rabu, dst.
  type: 'Easy' | 'Tempo' | 'Interval' | 'Long Run' | 'Rest' | 'Race';
  title: string;
  distanceKm: number;
  targetPace: string;
  description: string;
  durationMinutes: number;
}

export interface WeeklyPlan {
  weekNumber: number;
  phase: 'Base' | 'Build' | 'Peak' | 'Taper' | 'Race Week';
  totalKm: number;
  workouts: Workout[];
}

export interface TrainingPlanResult {
  paceZones: PaceZones;
  weeks: WeeklyPlan[];
}