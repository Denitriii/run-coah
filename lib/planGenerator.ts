// lib/planGenerator.ts
import {
  PaceZones,
  RaceDistance,
  TrainingPlanResult,
  UserTrainingInput,
  WeeklyPlan,
  Workout,
} from '@/types/training';

const DISTANCE_KM: Record<RaceDistance, number> = {
  '5K': 5,
  '10K': 10,
  'HM': 21.1,
  'FM': 42.2,
};

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

// Helper: ubah detik/km menjadi format mm:ss /km
function formatPace(secondsPerKm: number): string {
  const mins = Math.floor(secondsPerKm / 60);
  const secs = Math.round(secondsPerKm % 60);
  return `${mins}:${secs.toString().padStart(2, '0')} /km`;
}

// Helper: hitung zona pace berdasarkan target race pace
function calculatePaceZones(distanceKm: number, targetTimeMinutes: number): {
  zones: PaceZones;
  racePaceSec: number;
} {
  const racePaceSec = (targetTimeMinutes * 60) / distanceKm;

  // Rumus pendekatan sederhana berdasarkan race pace target
  const easyLow = racePaceSec + 65;   // ~1:05 lebih lambat dari race pace
  const easyHigh = racePaceSec + 95;  // ~1:35 lebih lambat dari race pace
  const tempoLow = racePaceSec + 10;
  const tempoHigh = racePaceSec + 20;
  const intervalLow = Math.max(racePaceSec - 25, 150);
  const intervalHigh = Math.max(racePaceSec - 10, 165);

  return {
    zones: {
      easy: `${formatPace(easyLow)} - ${formatPace(easyHigh)}`,
      tempo: `${formatPace(tempoLow)} - ${formatPace(tempoHigh)}`,
      interval: `${formatPace(intervalLow)} - ${formatPace(intervalHigh)}`,
      racePace: formatPace(racePaceSec),
    },
    racePaceSec,
  };
}

// Helper: tentukan fase latihan per minggu
function getWeekPhase(week: number, totalWeeks: number): WeeklyPlan['phase'] {
  if (week === totalWeeks) return 'Race Week';
  if (week === totalWeeks - 1 && totalWeeks >= 6) return 'Taper';
  if (week >= Math.ceil(totalWeeks * 0.7)) return 'Peak';
  if (week >= Math.ceil(totalWeeks * 0.35)) return 'Build';
  return 'Base';
}

// Helper: pola hari latihan berdasarkan jumlah hari per minggu (0=Minggu, 1=Senin, dst)
function getTrainingDayIndices(daysPerWeek: number): number[] {
  if (daysPerWeek <= 3) return [2, 4, 0];          // Selasa, Kamis, Minggu
  if (daysPerWeek === 4) return [2, 4, 6, 0];      // Selasa, Kamis, Sabtu, Minggu
  return [1, 2, 4, 6, 0];                          // Senin, Selasa, Kamis, Sabtu, Minggu
}

// Helper: tambah hari ke objek Date dan format YYYY-MM-DD
function addDays(dateStr: string, days: number): { iso: string; dayIndex: number } {
  const date = new Date(dateStr + 'T00:00:00');
  date.setDate(date.getDate() + days);
  const iso = date.toISOString().split('T')[0];
  return { iso, dayIndex: date.getDay() };
}

export function generateTrainingPlan(input: UserTrainingInput): TrainingPlanResult {
  const distKm = DISTANCE_KM[input.distance];
  const { zones, racePaceSec } = calculatePaceZones(distKm, input.targetTimeMinutes);
  const activeDayIndices = getTrainingDayIndices(input.daysPerWeek);

  const weeks: WeeklyPlan[] = [];
  let weeklyVolume = Math.max(input.currentWeeklyKm, distKm * 1.5);

  for (let w = 1; w <= input.weeks; w++) {
    const phase = getWeekPhase(w, input.weeks);

    // Atur progresi jarak mingguan (maks +10% saat Build/Peak, turun saat Taper)
    if (w > 1) {
      if (phase === 'Build' || phase === 'Peak') {
        weeklyVolume = Math.round(weeklyVolume * 1.08);
      } else if (phase === 'Taper') {
        weeklyVolume = Math.round(weeklyVolume * 0.75);
      } else if (phase === 'Race Week') {
        weeklyVolume = Math.round(distKm + Math.min(weeklyVolume * 0.4, 15));
      }
    }

    const workouts: Workout[] = [];
    const weekStartOffset = (w - 1) * 7;

    // Distribusi porsi jarak per tipe latihan
    const longRunKm = Math.round(weeklyVolume * 0.35 * 10) / 10;
    const qualityRunKm = Math.round(weeklyVolume * 0.25 * 10) / 10;
    const remainingKm = Math.max(weeklyVolume - longRunKm - qualityRunKm, 3);
    const easyDaysCount = Math.max(activeDayIndices.length - 2, 1);
    const easyRunKm = Math.round((remainingKm / easyDaysCount) * 10) / 10;

    for (let d = 0; d < 7; d++) {
      const { iso, dayIndex } = addDays(input.startDate, weekStartOffset + d);
      const dayName = DAY_NAMES[dayIndex];

      // Race Day di hari terakhir minggu terakhir
      if (w === input.weeks && d === 6) {
        workouts.push({
          date: iso,
          dayName,
          type: 'Race',
          title: `🏁 Race Day: ${input.distance}`,
          distanceKm: distKm,
          targetPace: zones.racePace,
          description: `Hari perlombaan! Target waktu: ${input.targetTimeMinutes} menit (${zones.racePace}). Jangan lupa pemanasan ringan 10 menit sebelum start.`,
          durationMinutes: Math.round(input.targetTimeMinutes),
        });
        continue;
      }

      if (!activeDayIndices.includes(dayIndex)) {
        workouts.push({
          date: iso,
          dayName,
          type: 'Rest',
          title: 'Istirahat / Recovery',
          distanceKm: 0,
          targetPace: '-',
          description: 'Fokus istirahat, tidur cukup, hidrasi, atau stretching ringan.',
          durationMinutes: 0,
        });
        continue;
      }

      // Hari Minggu (index 0) -> Long Run
      if (dayIndex === 0) {
        const km = phase === 'Race Week' ? Math.round(distKm * 0.4) : longRunKm;
        const estMinutes = Math.round((km * (racePaceSec + 80)) / 60);
        workouts.push({
          date: iso,
          dayName,
          type: 'Long Run',
          title: phase === 'Taper' ? 'Taper Long Run' : 'Long Run',
          distanceKm: km,
          targetPace: zones.easy,
          description: `Lari santai jarak jauh untuk membangun daya tahan aerobik. Pertahankan napas tetap nyaman.`,
          durationMinutes: estMinutes,
        });
      }
      // Hari Kamis (index 4) -> Latihan Kualitas (Tempo / Interval)
      else if (dayIndex === 4) {
        const isInterval = w % 2 === 0 && phase !== 'Base';
        const km = phase === 'Race Week' ? 3 : qualityRunKm;
        const pace = isInterval ? zones.interval : zones.tempo;
        const estMinutes = Math.round((km * (racePaceSec + 20)) / 60);
        workouts.push({
          date: iso,
          dayName,
          type: isInterval ? 'Interval' : 'Tempo',
          title: isInterval ? 'Speedwork / Interval' : 'Tempo Run',
          distanceKm: km,
          targetPace: pace,
          description: isInterval
            ? `Pemanasan 10 menit, lanjut repetisi cepat (mis. 6x400m atau 4x800m di pace ${pace}) diselingi jalan/jogging 90 detik, pendinginan 10 menit.`
            : `Lari stabil di ambang laktat (${pace}) untuk membiasakan tubuh menahan kecepatan tinggi.`,
          durationMinutes: estMinutes,
        });
      }
      // Hari latihan lainnya -> Easy Run
      else {
        const km = phase === 'Race Week' ? 3 : easyRunKm;
        const estMinutes = Math.round((km * (racePaceSec + 80)) / 60);
        workouts.push({
          date: iso,
          dayName,
          type: 'Easy',
          title: 'Easy Run',
          distanceKm: km,
          targetPace: zones.easy,
          description: `Lari santai dengan intensitas ringan (bisa sambil mengobrol).`,
          durationMinutes: estMinutes,
        });
      }
    }

    const actualTotalKm = Math.round(
      workouts.reduce((sum, item) => sum + item.distanceKm, 0) * 10
    ) / 10;

    weeks.push({
      weekNumber: w,
      phase,
      totalKm: actualTotalKm,
      workouts,
    });
  }

  return {
    paceZones: zones,
    weeks,
  };
}