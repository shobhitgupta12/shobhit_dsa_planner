import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useOS, Btn, Head, Panel, Dialog, Field, Progress, Add, Mark } from './ui'
import { ProblemSet } from './ProblemSet'
import { TrackBars, GoalList, Weekly } from './Dashboard'
import { START, SPRINT, END, goal, tracks, courses, courseByCode } from '../shared/data'
import { range, format, weekday, monday, shift, gap, pct, duration, finished } from '../shared/planner'

export function DayEditor() {
  const {
    date,
    stats,
    put,
    open,
    remove,
    data,
    modal: { day, add, course },
  } = useOS()
  const [plan, set] = useState(() => {
    const p = stats.plan(day)
    if (course) {
      const session = { ...goal(), track: course.code, title: course.name, minutes: 15 }
      return {
        ...p,
        rest: false,
        hours: Math.min(24, (p.rest ? 0 : p.hours) + 0.25),
        goals: [session, ...p.goals],
      }
    }
    return add ? { ...p, rest: false, goals: [...p.goals, goal()] } : p
  })
  const field = { obj: plan, set }
  function adjustHours(next) {
    const hours = Number(next.hours)
    if (!course && hours > 0 && hours <= 24 && day >= START && day <= SPRINT) {
      const original = stats.plan(day, Number(plan.hours))
      const adjusted = stats.plan(day, hours)
      const custom = plan.goals.filter((g) => !['CoreCS', 'MERN', 'DSA'].includes(g.id))
      const updated = adjusted.goals.map((g) => {
        const current = plan.goals.find((existing) => existing.id === g.id)
        return current ? { ...current, minutes: g.minutes } : g
      })
      next = {
        ...next,
        goals: [...updated, ...custom],
        target: plan.target === original.target ? adjusted.target : plan.target,
      }
    }
    if (
      !course &&
      day > SPRINT &&
      hours > 0 &&
      hours <= 24 &&
      plan.target === stats.plan(day, Number(plan.hours)).target
    ) {
      next.target = stats.plan(day, hours).target
    }
    set(next)
  }
  const minutes = plan.goals.reduce((n, g) => n + Number(g.minutes), 0)
  return (
    <Dialog
      title={'Plan · ' + format(day, { dateStyle: 'full' })}
      onSubmit={() => put('plans', plan.rest ? { ...plan, goals: [], target: 0 } : plan)}
    >
      {course && (
        <p>
          Adding a 15-minute {course.code} session on {format(day)}. The available time includes this
          extra block, up to 24 hours. Adjust the hours or minutes below.
        </p>
      )}
      <Field {...field} label="College commitments or notes" field="commitment" />
      <Field {...field} label="Rest day (clears this day’s goals)" field="rest" type="checkbox" />
      {!plan.rest && (
        <>
          <div className="two">
            <Field
              {...field}
              set={adjustHours}
              field="hours"
              label="Available hours"
              type="number"
              min="0"
              max="24"
              step=".25"
              required
            />
            <Field
              {...field}
              field="target"
              label="A2Z target"
              type="number"
              min="0"
              max="495"
              required
            />
          </div>
          <p>
            Saving pins this day’s targets and goals.{' '}
            {!course && day >= START && day <= SPRINT
              ? 'Changing hours resets the three vacation blocks. A full CS and MERN day needs at least 3½ hours.'
              : ''}
          </p>
          {plan.goals.map((g) => {
            const opts = {
              obj: g,
              set: (v) => {
                const selected = courseByCode.get(v.track)
                if (
                  selected &&
                  v.track !== g.track &&
                  (!g.title || g.title === courseByCode.get(g.track)?.name)
                )
                  v.title = selected.name
                set({ ...plan, goals: plan.goals.map((x) => (x.id === g.id ? v : x)) })
              },
            }
            return (
              <div key={g.id} className="inset stack">
                <div className="flex gap-2 items-end">
                  <Field {...opts} field="title" label="Goal" required maxLength={200} />
                  <Btn
                    icon={Trash2}
                    title="Remove goal"
                    onClick={() => set({ ...plan, goals: plan.goals.filter((x) => x.id !== g.id) })}
                  />
                </div>
                <div className="two">
                  <Field {...opts} field="track" label="Track" options={tracks} />
                  <Field
                    {...opts}
                    field="minutes"
                    type="number"
                    min="1"
                    max="1440"
                    required
                    label="Minutes"
                  />
                </div>
                <Field {...opts} field="done" label="Completed" type="checkbox" disabled={day > date} />
              </div>
            )
          })}
          <div className="between">
            <button
              className="link"
              type="button"
              onClick={() => set({ ...plan, goals: [...plan.goals, goal()] })}
            >
              <Plus size={16} />
              Add goal
            </button>
            <small className={minutes > plan.hours * 60 ? 'warn' : ''}>
              {duration(minutes)} allocated {minutes > plan.hours * 60 ? '· Over budget' : ''}
            </small>
          </div>
        </>
      )}
      {data.plans.some((p) => p.id === day) && (
        <button type="button" className="link" onClick={() => remove('plans', plan)}>
          Reset to automatic plan
        </button>
      )}
    </Dialog>
  )
}
function CollegeSubjects({ day, pick }) {
  const { data, stats, open } = useOS()
  const goals = stats.dayStats(day).goals
  const upcoming = new Map()
  for (const d of stats.days) {
    if (d <= day) continue
    for (const g of stats.plan(d).goals) {
      if (courseByCode.has(g.track) && !upcoming.has(g.track) && !g.done) upcoming.set(g.track, d)
    }
    if (upcoming.size === courses.length) break
  }
  return (
    <Panel
      className="collegeSubjects"
      title="College subjects"
      action={<span className="pill">{courses.reduce((n, c) => n + c.credits, 0)} credits</span>}
    >
      <p>
        {data.settings.rotateCourses === false
          ? 'Automatic rotation is off. Choose a course to plan a session.'
          : 'Weekday revision rotates through these subjects from 12 Jan.'}
      </p>
      {courses.map((course) => {
        const { code, name, credits, type } = course
        const assigned = goals.filter((g) => g.track === code)
        const next = upcoming.get(code)
        return (
          <div key={code} className={'courseRow' + (assigned.length ? ' scheduled' : '')}>
            <div>
              <div className="courseMeta">
                <b>{code}</b>
                <small>
                  {credits} credits · {type}
                </small>
              </div>
              <strong>{name}</strong>
              {assigned.length > 0 ? (
                <small>
                  {assigned.every((g) => g.done) ? 'Completed' : 'Scheduled'} ·{' '}
                  {duration(assigned.reduce((n, g) => n + g.minutes, 0))}
                </small>
              ) : (
                next && (
                  <button className="link" onClick={() => pick(next)}>
                    Next · {format(next)} <ChevronRight size={13} />
                  </button>
                )
              )}
            </div>
            <button
              className="secondary"
              aria-label={(assigned.length ? 'Edit ' : 'Plan ') + code}
              onClick={() => open('day', { day, course: assigned.length ? undefined : course })}
            >
              {assigned.length ? (
                'Edit'
              ) : (
                <>
                  {' '}
                  <Plus size={14} /> Plan
                </>
              )}
            </button>
          </div>
        )
      })}
    </Panel>
  )
}
export function Planner() {
  const { date, stats, open } = useOS()
  const [params, changeParams] = useSearchParams()
  const requested = params.get('day')
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(requested) && !Number.isNaN(Date.parse(requested)) ? requested : date
  const pick = (d) => changeParams(d === date ? {} : { day: d }, { replace: true })
  const [mode, set] = useState('Week')
  const first = day.slice(0, 8) + '01'
  const month = (d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, 1))
  function change(n) {
    if (mode !== 'Month') return pick(shift(day, n * (mode === 'Week' ? 7 : 1)))
    const m = month(first)
    m.setUTCMonth(m.getUTCMonth() + n)
    pick(m.toISOString().slice(0, 10))
  }
  const days =
    mode === 'Day' ? [day] : range(monday(mode === 'Week' ? day : first), mode === 'Week' ? 7 : 42)
  const p = stats.dayStats(day)
  return (
    <div className="gridGap">
      <Head title="Study planner" sub="Adjust your time, set goals or take a day off.">
        <button className="secondary" onClick={() => open('hours')}>
          Default schedule
        </button>
        <Add onClick={() => open('day', { day, add: true })}>Add goal</Add>
      </Head>
      <Panel>
        <div className="between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <Btn title="Previous" icon={ChevronLeft} onClick={() => change(-1)} />
            <h2>{format(day, { month: 'long', year: 'numeric' })}</h2>
            <Btn title="Next" icon={ChevronRight} onClick={() => change(1)} />
            <button className="link" onClick={() => pick(date)}>
              Today
            </button>
          </div>
          <div className="tabs">
            {['Day', 'Week', 'Month'].map((m) => (
              <button key={m} className={mode === m ? 'selected' : ''} onClick={() => set(m)}>
                {m}
              </button>
            ))}
          </div>
        </div>
        {mode !== 'Day' && (
          <div className="calendar">
            {'Mon Tue Wed Thu Fri Sat Sun'.split(' ').map((n) => (
              <small key={n}>{n}</small>
            ))}
            {days.map((d) => {
              const b = stats.dayStats(d)
              return (
                <button
                  className={
                    d === day
                      ? 'selected'
                      : d.slice(0, 7) !== day.slice(0, 7) && mode === 'Month'
                        ? 'dim'
                        : ''
                  }
                  key={d}
                  onClick={() => pick(d)}
                >
                  <strong>{Number(d.slice(-2))}</strong>
                  <small>{b.rest ? 'Rest' : b.hours + 'h'}</small>
                  {!b.rest && (
                    <>
                      <span>
                        {b.assignedDone}/{b.target} <em>A2Z</em>
                      </span>
                      <Progress value={pct(finished(b.goals), b.goals.length)} />
                    </>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </Panel>
      <div className="duo">
        <Panel
          title={format(day, { weekday: 'long', month: 'short', day: 'numeric' })}
          action={
            <button className="link" onClick={() => open('day', { day })}>
              Edit day
            </button>
          }
        >
          <p>{p.commitment}</p>
          <p>
            {p.assignedDone} / {p.target} assigned A2Z entries · {duration(p.minutes)} of{' '}
            {duration(p.rest ? 0 : p.hours * 60)}
          </p>
          <GoalList day={day} />
          <p className="mt-3">
            {p.rest
              ? 'Rest day'
              : day <= SPRINT
                ? 'Vacation hours apply through 11 Jan.'
                : weekday(day) === 6
                  ? 'Sunday includes a weekly review.'
                  : weekday(day) === 5
                    ? 'Weekend hours apply.'
                    : 'College weekday hours apply.'}
          </p>
        </Panel>
        <CollegeSubjects day={day} pick={pick} />
      </div>
      {day >= START && day <= END && <ProblemSet day={day} compact />}
    </div>
  )
}
export function Roadmap() {
  const { stats: s, data, date, open } = useOS()
  const target = data.settings.sprintGoal
  const weekly = s.week.reduce((sum, p) => sum + p.target, 0),
    actual = s.week.reduce((sum, p) => sum + p.actual, 0)
  return (
    <div className="gridGap">
      <Head title="Six-month roadmap" sub="17 Dec 2026 – 17 Jun 2027">
        <button className="secondary" onClick={() => open('hours')}>
          Edit schedule
        </button>
      </Head>
      <Panel title={'Overall progress · ' + s.overall + '%'}>
        <Progress value={s.overall} />
        <p className="mt-3">Equal weight for A2Z, MERN project completion and Core CS readiness.</p>
      </Panel>
      <div className="metrics">
        {[
          ['A2Z remaining', s.remaining],
          ['Required per study day', s.active ? s.daily.toFixed(2) : '—'],
          ['This week', actual + ' / ' + weekly],
          [
            'Projected finish',
            s.projection
              ? format(s.projection, { month: 'short', day: 'numeric', year: 'numeric' })
              : 'Pending',
          ],
        ].map(([l, v]) => (
          <div className="metric" key={l}>
            <div>
              <p>{l}</p>
              <strong>{v}</strong>
            </div>
          </div>
        ))}
      </div>
      <Panel
        title={
          'A2Z · ' +
          (s.delta === 0
            ? 'On schedule'
            : Math.abs(s.delta) + (s.delta < 0 ? ' behind schedule' : ' ahead of schedule'))
        }
      >
        <p>
          {s.active} study days left. Targets adapt to your remaining hours. Projection uses the last
          seven calendar days of logged sheet work, excluding prior credit.
        </p>
        {s.remaining > 0 && (!s.active || !s.pace) && (
          <p className="mt-2 warn">
            {!s.active
              ? 'No study days left. Adjust your availability.'
              : 'Log a new A2Z solve to see a forecast.'}
          </p>
        )}
      </Panel>
      <div className="two">
        {['Vacation sprint', 'College schedule'].map((name, i) => (
          <Panel
            key={name}
            title={name}
            action={<small>{i ? '12 Jan – 17 Jun' : '17 Dec – 11 Jan'}</small>}
          >
            <h3>{i ? 'Finish all 495 entries' : 'Aim for ' + target + ' cumulative solves'}</h3>
            <p className="my-3">
              {i
                ? 'Scale weekday practice around classes. Use the weekend for catch-up, deployment and mock interviews.'
                : 'Reserve 2 hours for Core CS and 90 minutes for MERN every day. Use the rest for the A2Z queue, practicing on LeetCode where linked.'}
            </p>
            {!i && s.sprintDays > 0 && (
              <p className="mb-3">
                {Math.max(0, target - s.solved)} to go across {s.sprintDays} study days.
              </p>
            )}
            <Progress value={pct(s.solved, i ? 495 : target)} color={i ? 'cyan' : 'purple'} />
          </Panel>
        ))}
      </div>
      <div className="duo">
        <TrackBars />
        <Weekly />
      </div>
    </div>
  )
}
