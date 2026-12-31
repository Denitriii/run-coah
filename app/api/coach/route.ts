import { NextResponse } from 'next/server';
import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function POST(req: Request) {
  try {
    const { input, notes } = await req.json();

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: 'GROQ_API_KEY belum diatur di .env.local' },
        { status: 500 }
      );
    }

    const prompt = `Kamu adalah pelatih lari profesional berbahasa Indonesia.
Buatkan jadwal latihan lari LENGKAP dari Minggu 1 sampai Minggu ${input.weeks} berdasarkan data pelari berikut:
- Target Lomba: ${input.distance} dalam ${input.targetTimeMinutes} menit
- Durasi: ${input.weeks} minggu
- Frekuensi latihan: ${input.daysPerWeek} hari lari per minggu (sisanya Rest)
- Jarak Mingguan Saat Ini: ${input.currentWeeklyKm} km
- Tanggal Mulai: ${input.startDate}
- Catatan/Preferensi Pelari: ${notes || 'Tidak ada catatan khusus'}

Aturan wajib:
1. Buat tepat ${input.weeks} minggu (weekNumber 1 sampai ${input.weeks}).
2. Setiap minggu berisi tepat 7 hari (dimulai dari ${input.startDate} dan berurutan per hari).
3. Hari terakhir di minggu terakhir adalah tipe "Race".
4. Nilai "type" HANYA boleh salah satu dari: "Easy", "Tempo", "Interval", "Long Run", "Rest", "Race".
5. Nilai "phase" HANYA boleh salah satu dari: "Base", "Build", "Peak", "Taper", "Race Week".
6. Kenaikan jarak mingguan harus realistis dan aman (sekitar 5-10% per minggu, lalu turun di minggu Taper/Race Week).
7. Total jarak "totalKm" di tiap minggu harus sama dengan penjumlahan "distanceKm" seluruh workout di minggu tersebut.

Kembalikan JSON dengan struktur PERSIS seperti ini:
{
  "advice": "Ringkasan evaluasi target, tips sesuai catatan pelari, dan strategi race day (maks 200 kata).",
  "paceZones": {
    "easy": "m:ss - m:ss /km",
    "tempo": "m:ss - m:ss /km",
    "interval": "m:ss - m:ss /km",
    "racePace": "m:ss /km"
  },
  "weeks": [
    {
      "weekNumber": 1,
      "phase": "Base",
      "totalKm": 15,
      "workouts": [
        {
          "date": "YYYY-MM-DD",
          "dayName": "Senin",
          "type": "Easy",
          "title": "Judul sesi yang personal",
          "distanceKm": 4,
          "targetPace": "m:ss - m:ss /km",
          "description": "Instruksi latihan detail dan personal (1-2 kalimat).",
          "durationMinutes": 30
        }
      ]
    }
  ]
}`;

    const completion = await groq.chat.completions.create({
      model: 'meta-llama/llama-prompt-guard-2-86m',
      messages: [
        {
          role: 'system',
          content:
            'Kamu adalah pelatih lari profesional berbahasa Indonesia. Selalu jawab HANYA dengan objek JSON yang valid sesuai skema yang diminta.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.6,
      max_tokens: 6000,
      response_format: { type: 'json_object' },
    });

    const rawContent = completion.choices[0]?.message?.content;
    if (!rawContent) {
      throw new Error('Respons AI kosong');
    }

    const parsed = JSON.parse(rawContent);
    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Groq API Error:', error);
    return NextResponse.json(
      { error: 'Gagal membuat jadwal dengan Groq AI. Coba lagi.' },
      { status: 500 }
    );
  }
}