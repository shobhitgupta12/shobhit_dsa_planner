import {
  START,
  SPRINT,
  END,
  courses,
  subjects,
  platforms,
  studyTrack,
  learningSubjects,
} from './data.js'
import { buildQueue, dailyLimit } from './a2z.js'
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
export const shift = (d, n) => new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10)
export const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
export const weekday = (d) => (new Date(d).getUTCDay() + 6) % 7
export const monday = (d) => shift(d, -weekday(d))
export const range = (d, n) => Array.from({ length: n }, (_, i) => shift(d, i))
export const format = (d, options = { day: 'numeric', month: 'short' }) =>
  d ? new Date(d).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' }) : '—'
export const pct = (n, total) => (total ? Math.min(100, Math.round((n * 100) / total)) : 0)
export const finished = (items) => items.filter((i) => i.done).length
export const projectPct = (p) => pct(finished(p.tasks), p.tasks.length)
export const duration = (m) =>
  [Math.floor(m / 60) ? Math.floor(m / 60) + 'h' : '', m % 60 ? (m % 60) + 'm' : '']
    .filter(Boolean)
    .join(' ') || '0m'
export const nextDue = (d, n, confidence) =>
  shift(d, confidence <= 2 ? 1 : [1, 3, 7, 14, 30][Math.min(4, n)])
// Count weekdays since the first college day. Saved plans never change later dates.
function courseForDay(day) {
  if (day <= SPRINT || day > END || weekday(day) >= 5) return null
  const first = shift(SPRINT, 1)
  const weeks = gap(monday(first), monday(day)) / 7
  const index = weeks * 5 + weekday(day) - weekday(first)
  return courses[index % courses.length]
}
export function overview(data, date) {
  const { problems, topics, projects, plans, settings: s } = data
  const sheet = problems.filter((p) => p.platform === platforms[0])
  const solved = finished(sheet) + s.prior
  const remaining = 495 - solved
  const tracks = subjects.map((subject) => topics.filter((t) => t.subject === subject))
  const mern = projects.length
    ? Math.round(projects.reduce((a, p) => a + projectPct(p), 0) / projects.length)
    : 0
  const overall = Math.round(
    ((solved / 495 + mern / 100 + finished(topics) / (topics.length || 1)) * 100) / 3,
  )
  const events = [],
    counts = {},
    saved = new Map(plans.map((p) => [p.id, p]))
  const event = (day, kind, title) => {
    if (day && day <= date) events.push({ day, kind, title })
  }
  for (const p of sheet) if (p.done && p.done !== 'undated') counts[p.done] = (counts[p.done] || 0) + 1
  const learning = data.learning ?? []
  const entries = [...problems, ...topics, ...learning]
  for (const item of entries) {
    if (item.done !== 'undated') event(item.done, studyTrack(item), item.title)
    for (const d of item.reviews) event(d, 'Revision', item.title)
  }
  for (const p of projects) for (const t of p.tasks) event(t.done, 'MERN', p.title + ' · ' + t.title)
  for (const p of plans) for (const g of p.goals) if (g.done) event(p.id, 'Study', g.title)
  events.sort((a, b) => b.day.localeCompare(a.day))
  const heat = {}
  for (const e of events) heat[e.day] = (heat[e.day] || 0) + 1
  let streak = 0
  for (let day = heat[date] ? date : shift(date, -1); heat[day]; day = shift(day, -1)) streak++
  const hours = (d) => {
    const plan = saved.get(d)
    if (plan) return plan.rest ? 0 : plan.hours
    if (d < START || d > END) return 0
    return d <= SPRINT ? s.sprintHours : weekday(d) >= 5 ? s.weekendHours : s.weekdayHours
  }
  const days = range(START, gap(START, END) + 1)
  const baseline =
    s.prior + sheet.filter((p) => p.done === 'undated' || (p.done && p.done < START)).length
  const queue = buildQueue({ sheet, days, date, settings: s, saved, hours })
  const weight = (d) => (hours(d) ? (saved.get(d)?.target ?? dailyLimit(d, hours(d), queue.pace)) : 0)
  function plan(d, overrideHours) {
    const target =
      overrideHours === undefined
        ? queue.get(d).target
        : Math.min(queue.pending.length, dailyLimit(d, overrideHours, queue.pace))
    if (overrideHours === undefined && saved.has(d)) return { ...saved.get(d), target }
    const h = overrideHours ?? hours(d)
    const weekend = weekday(d) >= 5
    const goals = []
    function add(track, title, fraction) {
      const minutes = Math.round(h * 60 * fraction)
      if (minutes) goals.push({ id: track.replace(' ', ''), title, track, minutes, done: false })
    }
    if (h && d >= START && d <= SPRINT) {
      const budget = Math.round(h * 60)
      const core = Math.min(120, budget),
        mern = Math.min(90, budget - core)
      add(
        'Core CS',
        'Revise ' + subjects[Math.abs(gap(START, d)) % 4] + ' interview concepts',
        core / budget,
      )
      add('MERN', 'Build a MERN project feature', mern / budget)
      add(
        'DSA',
        target
          ? 'Solve ' + target + ' A2Z problems with LeetCode where linked'
          : 'Review earlier solutions',
        Math.max(0, budget - 210) / budget,
      )
    } else if (h) {
      add(
        'DSA',
        target
          ? 'Solve ' + target + ' A2Z problem' + (target === 1 ? '' : 's')
          : 'Review earlier solutions',
        0.5,
      )
      add('MERN', weekend ? 'Catch up on project tasks' : 'Build a MERN project feature', 0.25)
      add('Core CS', 'Revise ' + subjects[Math.abs(gap(START, d)) % 4] + ' concepts', 1 / 6)
      const course = s.rotateCourses !== false && courseForDay(d)
      add(
        course ? course.code : 'Revision',
        course
          ? course.name
          : weekday(d) === 6
            ? 'Weekly review and catch-up'
            : 'Review notes and weak spots',
        1 / 12,
      )
    }
    return { id: d, hours: h, target, goals, rest: !h, commitment: '' }
  }
  const dayStats = (d) => {
    const p = plan(d),
      actual = counts[d] || 0
    const goals = p.goals.map((g) => ({
      ...g,
      done: g.done || !!(g.id === 'DSA' && p.target && queue.get(d).completed >= p.target),
    }))
    return {
      ...p,
      goals,
      actual,
      assignedDone: queue.get(d).completed,
      minutes: goals.reduce((sum, g) => sum + (g.done ? g.minutes : 0), 0),
    }
  }
  const active = days.filter((d) => d >= date && weight(d) > 0).length
  const sprintDays = days.filter((d) => d >= date && d <= SPRINT && weight(d) > 0).length
  const daily = remaining / (active || 1)
  const past = range(shift(date, -6), 7).filter((d) => d >= START)
  const pace = past.reduce((a, d) => a + (counts[d] || 0), 0) / (past.length || 1)
  const projection = !remaining ? date : pace ? shift(date, Math.ceil(remaining / pace)) : null

  const milestone = Math.max(baseline, s.sprintGoal)
  const expected =
    date <= START
      ? baseline
      : date <= SPRINT
        ? baseline + ((milestone - baseline) * gap(START, date)) / (gap(START, SPRINT) + 1)
        : milestone + (495 - milestone) * Math.min(1, gap(shift(SPRINT, 1), date) / gap(SPRINT, END))
  const delta = solved - Math.round(date > END ? 495 : expected)
  const week = range(monday(date), 7).map(dayStats)
  const due = entries.filter((x) => x.due).sort((a, b) => a.due.localeCompare(b.due))
  return {
    plan,
    dayStats,
    queue,
    week,
    tracks,
    learningGroups: learningSubjects.map((subject) => [
      subject,
      learning.filter((t) => t.subject === subject),
    ]),
    solved,
    remaining,
    mern,
    overall,
    events,
    heat,
    streak,
    days,
    active,
    sprintDays,
    daily,
    projection,
    delta,
    due,
    pace,
  }
}
