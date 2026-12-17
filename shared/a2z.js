import { START, SPRINT, END } from './data.js'

// Sorting is the first topic after the 83 beginner entries in this edition.
export const sortingStart = 84
export const paceDefaults = { vacation: 6, weekend: 7, college: 2 }

export function sheetNumber(item) {
  const match = /^sheet-(\d+)$/.exec(item.id)
  return match ? Number(match[1]) + 1 : null
}
export function dayType(day) {
  if ([0, 6].includes(new Date(day).getUTCDay())) return 'weekend'
  return day <= SPRINT ? 'vacation' : 'college'
}
export function dailyLimit(day, hours, pace) {
  if (!hours || day < START || day > END) return 0
  const available = day <= SPRINT ? Math.max(0, hours - 3.5) : hours
  const normal = day <= SPRINT ? 2.5 : dayType(day) === 'weekend' ? 5 : 3
  return Math.ceil(pace[dayType(day)] * Math.min(1, available / normal))
}

// Only actual completions remove work. Future dates are a forecast, never a persisted cursor.
export function buildQueue({ sheet, days, date, settings, saved, hours }) {
  const pace = { ...paceDefaults, ...settings.pace }
  const ordered = sheet
    .filter((p) => sheetNumber(p) >= sortingStart && sheetNumber(p) <= 495)
    .sort((a, b) => sheetNumber(a) - sheetNumber(b))
  const pending = ordered.filter((item) => !item.done)
  const history = new Map()
  for (const item of ordered) {
    if (!item.done || item.done === 'undated') continue
    if (!history.has(item.done)) history.set(item.done, [])
    history.get(item.done).push(item)
  }
  const byDay = new Map(),
    schedule = []
  let cursor = 0,
    finish = null
  const empty = { items: [], completed: 0, target: 0 }
  for (const day of days) {
    const h = hours(day)
    const limit = h ? (saved.get(day)?.target ?? dailyLimit(day, h, pace)) : 0
    const logged = history.get(day) || []
    if (day < date) {
      byDay.set(day, { items: logged, completed: logged.length, target: limit })
      continue
    }
    const planned = pending.slice(cursor, cursor + Math.max(0, limit - logged.length))
    cursor += planned.length
    const items = [...logged, ...planned].sort((a, b) => sheetNumber(a) - sheetNumber(b))
    const set = { day, items, target: Math.min(limit, items.length), completed: logged.length }
    byDay.set(day, set)
    if (items.length) schedule.push(set)
    if (!finish && pending.length && cursor === pending.length) finish = day
  }
  return {
    pace,
    ordered,
    pending,
    schedule,
    finish,
    unscheduled: pending.slice(cursor),
    get: (day) => byDay.get(day) ?? empty,
  }
}
