// Échéances mensuelles des abonnés, en jours du calendrier : « 2026-12-24 ».

/** « Bientôt » : à partir de ce nombre de jours avant l'échéance. */
export const SOON_DAYS = 3

const ms = (day: string): number => Date.parse(`${day}T00:00:00Z`)
export const dayOfMonth = (day: string): number => Number(day.slice(8, 10))

/** `anchor` : jour voulu ; un mois plus court s'arrête à son dernier jour. */
export function addMonths(day: string, months: number, anchor: number): string {
  const date = new Date(ms(day))
  const [year, month] = [date.getUTCFullYear(), date.getUTCMonth() + months]
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month, Math.min(anchor, last))).toISOString().slice(0, 10)
}

/** Négatif : jours de retard. */
export const daysUntil = (dueOn: string, today: string): number => Math.round((ms(dueOn) - ms(today)) / 86_400_000)

export function dueState(dueOn: string, today: string): 'late' | 'soon' | 'ok' {
  const days = daysUntil(dueOn, today)
  return days < 0 ? 'late' : days <= SOON_DAYS ? 'soon' : 'ok'
}

/** Un abonné suspendu et en retard n'a pas eu Internet : son mois part d'aujourd'hui. */
export function nextDue(
  due: { dueOn: string; dueDay: number; suspended: boolean },
  months: number,
  today: string
): { dueOn: string; dueDay: number } {
  const restart = due.suspended && due.dueOn < today
  const [from, dueDay] = restart ? [today, dayOfMonth(today)] : [due.dueOn, due.dueDay]
  return { dueOn: addMonths(from, months, dueDay), dueDay }
}
