'use client';

import { useEffect, useState } from 'react';
import {
  Activity,
  Calendar,
  Download,
  Flag,
  Flame,
  Gauge,
  Timer,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { generateTrainingPlan } from '@/lib/planGenerator';
import { downloadTrainingPlanICS } from '@/lib/icsExporter';
import {
  RaceDistance,
  TrainingPlanResult,
  UserTrainingInput,
  Workout,
} from '@/types/training';

const PHASE_COLORS: Record<string, string> = {
  Base: 'bg-blue-100 text-blue-700',
  Build: 'bg-amber-100 text-amber-700',
  Peak: 'bg-rose-100 text-rose-700',
  Taper: 'bg-emerald-100 text-emerald-700',
  'Race Week': 'bg-purple-100 text-purple-700',
};

const WORKOUT_BADGE: Record<Workout['type'], string> = {
  Easy: 'bg-sky-50 text-sky-700 border-sky-200',
  Tempo: 'bg-amber-50 text-amber-700 border-amber-200',
  Interval: 'bg-rose-50 text-rose-700 border-rose-200',
  'Long Run': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Rest: 'bg-slate-50 text-slate-500 border-slate-200',
  Race: 'bg-purple-50 text-purple-700 border-purple-200',
};

export default function Home() {
  const [input, setInput] = useState<UserTrainingInput>({
    distance: '5K',
    targetTimeMinutes: 25,
    weeks: 8,
    startDate: '', // <-- kosongkan dulu saat initial render
    currentWeeklyKm: 15,
    daysPerWeek: 4,
  });

  // Isi tanggal hari ini setelah komponen dimuat di browser
  useEffect(() => {
    setInput((prev) => ({
      ...prev,
      startDate: new Date().toISOString().split('T')[0],
    }));
  }, []);

  const [plan, setPlan] = useState<TrainingPlanResult | null>(null);
  const [activeWeek, setActiveWeek] = useState<number>(1);

  const handleGenerate = async (e: React.FormEvent) => {
  e.preventDefault();
  setLoadingAI(true);
  setAiAdvice(null);
  setPlan(null);

  try {
    const res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input, notes }),
    });

    const data = await res.json();

    if (!res.ok) {
      setAiAdvice(`Error: ${data.error}`);
      return;
    }

    setPlan({
      paceZones: data.paceZones,
      weeks: data.weeks,
    });
    setAiAdvice(data.advice);
    setActiveWeek(1);
  } catch {
    setAiAdvice('Gagal terhubung ke server AI Coach.');
  } finally {
    setLoadingAI(false);
  }
};

  const handleExport = () => {
    if (!plan) return;
    downloadTrainingPlanICS(
      plan.weeks,
      `RunPlan ${input.distance} (${input.targetTimeMinutes}m)`
    );
  };
  const handleAskCoach = async () => {
  if (!plan) return;
  setLoadingAI(true);
  setAiAdvice(null);
  try {
    const res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input,
        paceZones: plan.paceZones,
        notes,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setAiAdvice(data.advice);
    } else {
      setAiAdvice(`Error: ${data.error}`);
    }
  } catch {
    setAiAdvice('Gagal terhubung ke server AI Coach.');
  } finally {
    setLoadingAI(false);
  }
};

  const chartData =
    plan?.weeks.map((w) => ({
      name: `W${w.weekNumber}`,
      km: w.totalKm,
      phase: w.phase,
    })) ?? [];

  const currentWeekData = plan?.weeks.find((w) => w.weekNumber === activeWeek);
  const [notes, setNotes] = useState('');
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [loadingAI, setLoadingAI] = useState(false);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-600 text-white rounded-xl">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">RunPlan AI</h1>
              <p className="text-sm text-slate-500">
                Generator jadwal latihan lari otomatis & export kalender (.ics)
              </p>
            </div>
          </div>

          {plan && (
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export .ICS
            </button>
          )}
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Input */}
        <section className="lg:col-span-1">
          <form
            onSubmit={handleGenerate}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 sticky top-6"
          >
            <h2 className="font-semibold text-lg flex items-center gap-2">
              <Flag className="w-5 h-5 text-emerald-600" />
              Target Latihan
            </h2>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Jarak Target
              </label>
              <select
                value={input.distance}
                onChange={(e) =>
                  setInput({ ...input, distance: e.target.value as RaceDistance })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="5K">5K (5 km)</option>
                <option value="10K">10K (10 km)</option>
                <option value="HM">Half Marathon (21.1 km)</option>
                <option value="FM">Full Marathon (42.2 km)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Target Waktu (menit)
              </label>
              <input
                type="number"
                min={12}
                max={420}
                value={input.targetTimeMinutes}
                onChange={(e) =>
                  setInput({
                    ...input,
                    targetTimeMinutes: Number(e.target.value),
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Durasi (minggu)
                </label>
                <input
                  type="number"
                  min={4}
                  max={20}
                  value={input.weeks}
                  onChange={(e) =>
                    setInput({ ...input, weeks: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Hari / minggu
                </label>
                <select
                  value={input.daysPerWeek}
                  onChange={(e) =>
                    setInput({ ...input, daysPerWeek: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value={3}>3 Hari</option>
                  <option value={4}>4 Hari</option>
                  <option value={5}>5 Hari</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Jarak Mingguan Saat Ini (km)
              </label>
              <input
                type="number"
                min={5}
                max={150}
                value={input.currentWeeklyKm}
                onChange={(e) =>
                  setInput({
                    ...input,
                    currentWeeklyKm: Number(e.target.value),
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tanggal Mulai
              </label>
              <input
                type="date"
                value={input.startDate}
                onChange={(e) =>
                  setInput({ ...input, startDate: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm rounded-lg transition cursor-pointer"
            >
              Buat Jadwal Latihan
            </button>
          </form>
        </section>

        {/* Hasil Jadwal */}
        <section className="lg:col-span-2 space-y-6">
          {!plan ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <Calendar className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="font-semibold text-slate-800">
                Belum ada jadwal yang dibuat
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Isi target lari kamu di sebelah kiri, lalu klik{' '}
                <span className="font-medium text-slate-700">
                  Buat Jadwal Latihan
                </span>
                .
              </p>
            </div>
          ) : (
            <>
              {/* Kartu Zona Pace */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-sky-600 mb-1">
                    <Activity className="w-3.5 h-3.5" /> Easy Run
                  </div>
                  <p className="text-xs sm:text-sm font-bold whitespace-nowrap text-slate-900">
                    {plan.paceZones.easy}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-amber-600 mb-1">
                    <Gauge className="w-3.5 h-3.5" /> Tempo
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {plan.paceZones.tempo}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-rose-600 mb-1">
                    <Flame className="w-3.5 h-3.5" /> Interval
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {plan.paceZones.interval}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-purple-600 mb-1">
                    <Timer className="w-3.5 h-3.5" /> Race Pace
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {plan.paceZones.racePace}
                  </p>
                </div>
              </div>
              <div className="bg-gradient-to-br from-emerald-50 to-white p-5 rounded-2xl border border-emerald-200 shadow-sm space-y-3">
                <h3 className="font-semibold text-sm text-emerald-900">
                  ✨ Konsultasi AI Coach (Personal)
                </h3>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Saya hanya bisa lari sore, pernah cedera lutut kanan, dan sering lari di jalan berbukit..."
                  className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  onClick={handleAskCoach}
                  disabled={loadingAI}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-medium rounded-lg transition cursor-pointer"
                >
                  {loadingAI ? 'Menganalisis jadwal...' : 'Minta Saran AI Coach'}
                </button>

                {aiAdvice && (
                  <div className="mt-3 p-4 bg-white rounded-xl border border-emerald-100 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {aiAdvice}
                  </div>
                )}
              </div>

              {/* Grafik Progresi Kilometer */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="font-semibold text-sm text-slate-800 mb-4">
                  Progresi Total Jarak per Minggu (km)
                </h3>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} unit=" km" width={48} />
                      <Tooltip
                        formatter={(value) => [`${value} km`, 'Total Jarak']}
                      />
                      <Bar
                        dataKey="km"
                        fill="#059669"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Tabs Minggu + Daftar Latihan */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex gap-2 overflow-x-auto">
                  {plan.weeks.map((week) => (
                    <button
                      key={week.weekNumber}
                      onClick={() => setActiveWeek(week.weekNumber)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                        activeWeek === week.weekNumber
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Minggu {week.weekNumber}
                    </button>
                  ))}
                </div>

                {currentWeekData && (
                  <div className="p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2.5">
                        <h3 className="font-bold text-slate-900">
                          Minggu {currentWeekData.weekNumber}
                        </h3>
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                            PHASE_COLORS[currentWeekData.phase]
                          }`}
                        >
                          {currentWeekData.phase}
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-emerald-700">
                        Total: {currentWeekData.totalKm} km
                      </span>
                    </div>

                    <div className="space-y-3">
                      {currentWeekData.workouts.map((workout) => (
                        <div
                          key={workout.date}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-slate-500">
                                {workout.dayName}, {workout.date}
                              </span>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                                  WORKOUT_BADGE[workout.type]
                                }`}
                              >
                                {workout.type}
                              </span>
                            </div>
                            <p className="font-semibold text-sm text-slate-900">
                              {workout.title}
                            </p>
                            <p className="text-xs text-slate-600">
                              {workout.description}
                            </p>
                          </div>

                          {workout.type !== 'Rest' && (
                            <div className="sm:text-right shrink-0">
                              <p className="text-sm font-bold text-slate-900">
                                {workout.distanceKm} km
                              </p>
                              <p className="text-xs text-slate-500">
                                {workout.targetPace}
                              </p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}