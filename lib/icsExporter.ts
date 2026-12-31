// lib/icsExporter.ts
import { WeeklyPlan } from '@/types/training';

function formatICSDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

export function downloadTrainingPlanICS(weeks: WeeklyPlan[], planName = 'RunPlan Training') {
  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RunPlan//AI Running Coach//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${planName}`,
  ];

  let eventCount = 0;

  weeks.forEach((week) => {
    week.workouts.forEach((workout) => {
      // Lewati hari istirahat agar kalender tidak penuh
      if (workout.type === 'Rest') return;

      const start = new Date(workout.date + 'T06:00:00');
      const duration = Math.max(workout.durationMinutes, 30);
      const end = new Date(start.getTime() + duration * 60000);

      const summary = `${workout.title} (${workout.distanceKm} km)`;
      const description = `Minggu ${week.weekNumber} - Fase ${week.phase}\\nTarget Pace: ${workout.targetPace}\\n\\n${workout.description}`;

      icsLines.push(
        'BEGIN:VEVENT',
        `UID:runplan-${eventCount}-${start.getTime()}@runplan.app`,
        `DTSTAMP:${formatICSDate(new Date())}`,
        `DTSTART:${formatICSDate(start)}`,
        `DTEND:${formatICSDate(end)}`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:${description}`,
        'END:VEVENT'
      );

      eventCount++;
    });
  });

  icsLines.push('END:VCALENDAR');

  const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${planName.toLowerCase().replace(/\s+/g, '-')}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}