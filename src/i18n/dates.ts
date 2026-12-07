import { addDays, daysBetween, type LocalDate, type Period } from '@/domain/periods';

import { fr } from './fr';

function partsOf(date: LocalDate) {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { year, month: month - 1, day, weekday };
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** `07/12/2026` */
export function formatDate(date: LocalDate): string {
  const { year, month, day } = partsOf(date);
  return `${twoDigits(day)}/${twoDigits(month + 1)}/${year}`;
}

/** `14:05`, in the phone's time zone. */
export function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

/** `Aujourd’hui`, `Hier`, `Lundi 7 décembre`. The year appears only when it differs. */
export function formatDayTitle(date: LocalDate, today: LocalDate): string {
  if (date === today) return fr.dates.today;
  if (date === addDays(today, -1)) return fr.dates.yesterday;

  const { year, month, day, weekday } = partsOf(date);
  const suffix = year === partsOf(today).year ? '' : ` ${year}`;
  return `${fr.dates.weekdays[weekday]} ${day} ${fr.dates.months[month]}${suffix}`;
}

/** `Décembre 2026` for a calendar month, `25 nov. – 24 déc.` for any other range. */
export function formatPeriod(period: Period, today: LocalDate): string {
  if (period.kind === 'day') return formatDayTitle(period.start, today);

  const start = partsOf(period.start);
  const end = partsOf(period.end);
  if (period.kind === 'month' && start.day === 1) {
    return `${capitalize(fr.dates.months[start.month])} ${start.year}`;
  }

  const currentYear = partsOf(today).year;
  const short = ({ year, month, day }: typeof start) =>
    `${day} ${fr.dates.monthsShort[month]}${year === currentYear ? '' : ` ${year}`}`;
  return `${short(start)} – ${short(end)}`;
}

/** `Demain`, `Dans 5 jours`, `En retard de 2 jours`. */
export function formatCountdown(dueDate: LocalDate, today: LocalDate): string {
  const days = daysBetween(today, dueDate);
  if (days < 0) return fr.dates.lateBy(-days);
  if (days === 0) return fr.dates.today;
  return days === 1 ? fr.dates.tomorrow : fr.dates.inDays(days);
}
