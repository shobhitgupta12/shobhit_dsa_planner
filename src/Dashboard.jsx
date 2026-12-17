import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import {
  ArrowUpRight,
  ArrowRight,
  Flame,
  CodeXml,
  Layers,
  BookOpen,
  Clock3,
  CalendarDays,
  ChevronRight,
  Flag,
  ListChecks,
  ChartColumn,
  Plus,
  CalendarCheck2,
} from 'lucide-react'
import { useOS, Panel, Mark, Progress, CheckBox, tones, Btn } from './ui'
import {
  finished,
  pct,
  projectPct,
  format,
  duration,
  gap,
  monday,
  range,
  shift,
} from '../shared/planner'
import { studyTrack, tracks, subjects, START, SPRINT, END } from '../shared/data'
import Landscape from './Landscape'
import { NextProblem } from './ProblemSet'

export function TrackBars() {
  const { data, stats } = useOS()
  const rows = [
    ['Striver A2Z', stats.solved, 495, '/dsa'],
    [
      'MERN projects',
      data.projects.filter((p) => projectPct(p) === 100).length,
      data.projects.length,
      '/projects',
      stats.mern,
    ],
    ...stats.tracks.map((t, i) => [subjects[i], finished(t), t.length, '/cs?subject=' + i]),
    ['SQL & AI', finished(data.learning), data.learning.length, '/sql-ai'],
  ]
  return (
    <Panel
      title="Progress by track"
      action={
        <Link className="link" to="/roadmap">
          Roadmap <ArrowRight size={14} />
        </Link>
      }
    >
      <div className="stack">
        {rows.map(([title, n, total, path, value = pct(n, total)], i) => (
          <Link className="track" key={title} to={path}>
            <div className="between">
              <span>
                {title}{' '}
                <small>
                  {n} / {total}
                </small>
              </span>
              <b>{value}%</b>
            </div>
            <Progress value={value} color={tones[i % tones.length]} />
          </Link>
        ))}
      </div>
    </Panel>
  )
}
export function GoalList({ day }) {
  const { stats, put, open, date, busy } = useOS(),
    plan = stats.plan(day),
    p = stats.dayStats(day)
  function check(g) {
    if (g.id === 'DSA' && p.target && p.assignedDone >= p.target) return open('log')
    put('plans', {
      ...plan,
      goals: plan.goals.map((i) => (i.id === g.id ? { ...i, done: !i.done } : i)),
    })
  }
  return (
    <div>
      {p.goals.map((g) => (
        <div key={g.id} className="goal">
          <CheckBox
            label={g.title}
            done={g.done}
            disabled={busy || day > date}
            onClick={() => check(g)}
          />
          <button
            className={'goalTitle ' + (g.done ? 'muted' : '')}
            onClick={() => open('day', { day })}
          >
            {g.title}
          </button>
          <span className={'tag ' + tones[tracks.indexOf(g.track) % tones.length]}>{g.track}</span>
          <small>
            <Clock3 size={13} />
            {duration(g.minutes)}
          </small>
        </div>
      ))}
      {!p.goals.length && <p className="empty">{p.rest ? 'Rest day' : 'No goals yet'}</p>}
    </div>
  )
}
export function Weekly() {
  const { stats, date } = useOS()
  const [mode, set] = useState('Study hours')
  const rows = stats.week.map((p) => ({
    name: format(p.id, { weekday: 'short' }),
    id: p.id,
    Planned: p.rest ? 0 : mode === 'Study hours' ? p.hours : p.target,
    Completed: mode === 'Study hours' ? +(p.minutes / 60).toFixed(2) : p.actual,
  }))
  return (
    <Panel
      title="Weekly overview"
      action={
        <select
          className="tiny"
          aria-label="Weekly metric"
          value={mode}
          onChange={(e) => set(e.target.value)}
        >
          <option>Study hours</option>
          <option>A2Z solves</option>
        </select>
      }
    >
      <div className="legend">
        <i />
        Planned
        <i />
        Completed
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 0, left: -31, bottom: 0 }} barGap={-1}>
            <CartesianGrid vertical={false} stroke="#30303f" strokeDasharray="4 4" />
            <XAxis
              dataKey="name"
              tickLine={false}
              axisLine={false}
              dy={6}
              fontSize={12}
              tick={{ fill: '#a7a6bc' }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              fontSize={11}
              tick={{ fill: '#9796ae' }}
              tickFormatter={(v) => v + (mode === 'Study hours' ? 'h' : '')}
            />
            <Tooltip
              cursor={{ fill: '#ffffff06' }}
              contentStyle={{ background: '#1e1d2c', border: '1px solid #414055', borderRadius: 10 }}
            />
            <Bar
              isAnimationActive={false}
              dataKey="Planned"
              maxBarSize={21}
              radius={[5, 5, 0, 0]}
              fill="#534381"
            >
              {rows.map((row) => (
                <Cell key={row.id} fill={row.id === date ? '#9980fa' : '#554583'} />
              ))}
            </Bar>
            <Bar
              isAnimationActive={false}
              dataKey="Completed"
              maxBarSize={14}
              radius={[4, 4, 0, 0]}
              fill="#48d8b1"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}
export function Heatmap() {
  const { stats, date } = useOS()
  const days = range(shift(monday(date), -25 * 7), 182)
  return (
    <Panel title="Study activity" action={<small>Last 26 weeks</small>}>
      <div className="heat">
        {days.map((d) => (
          <span
            key={d}
            title={format(d) + ' · ' + (stats.heat[d] || 0) + ' activities'}
            style={{
              background:
                d > date
                  ? 'transparent'
                  : ['#282838', '#463673', '#6f54c3', '#9470fd', '#c4aeff'][
                      Math.min(4, stats.heat[d] || 0)
                    ],
            }}
          />
        ))}
      </div>
      <small className="mt-3 block">
        Darker squares indicate fewer activities. Each column is one week.
      </small>
    </Panel>
  )
}
export function Upcoming() {
  const { stats, open } = useOS()
  return (
    <Panel
      title="Upcoming revisions"
      action={
        <Link className="link" to="/revisions">
          View all <ArrowRight size={14} />
        </Link>
      }
    >
      {stats.due.slice(0, 5).map((x) => (
        <button key={x.id} className="row w-full" onClick={() => open('study', { item: x })}>
          <Mark track={studyTrack(x)} />
          <span className="grow">{x.title}</span>
          <small>{format(x.due)}</small>
        </button>
      ))}
      {!stats.due.length && (
        <div className="empty">
          <CalendarCheck2 />
          <p>Complete a problem or topic to schedule your first review.</p>
        </div>
      )}
    </Panel>
  )
}
export default function Dashboard() {
  const { data, stats: s, date, open, profile } = useOS()
  const day = s.dayStats(date),
    done = finished(day.goals)
  const cards = [
    ['A2Z progress', s.solved, 495, Layers, '/dsa'],
    [
      'TUF solved',
      profile?.tuf?.solved ?? '~' + data.settings.tuf,
      profile?.tuf?.total,
      CodeXml,
      '/dsa',
    ],
    [
      'LeetCode',
      profile?.leetcode?.solved ?? '~' + data.settings.leet,
      profile?.leetcode?.total,
      BookOpen,
      '/dsa',
    ],
    ['Current streak', s.streak, null, Flame, '/analytics'],
  ]
  return (
    <div className="gridGap">
      <section className="hero">
        <Landscape />
        <div className="heroText">
          <Link className="phase" to="/roadmap">
            <span />
            {date < START
              ? 'Starts 17 Dec'
              : date <= SPRINT
                ? 'Phase 1 · Vacation sprint'
                : date <= END
                  ? 'Phase 2 · College schedule'
                  : 'Roadmap ended'}
            <ChevronRight size={14} />
          </Link>
          <h1>
            Welcome back, Shobhit <span>👋</span>
          </h1>
          <div className="count">
            <CalendarDays size={16} />
            Day {Math.max(0, Math.min(s.days.length, gap(START, date) + 1))} of {s.days.length}
            <i />
            <Flag size={15} />
            {Math.max(0, gap(date, END))} days left until 17 Jun 2027
          </div>
          <Link className="track overall" to="/roadmap">
            <div className="between">
              Overall progress <b>{s.overall}%</b>
            </div>
            <Progress value={s.overall} />
          </Link>
        </div>
      </section>
      <div className="metrics">
        {cards.map(([label, n, total, Icon, path], i) => (
          <Link className="metric" to={path} key={label}>
            <Mark icon={Icon} color={['purple', 'cyan', 'pink', 'amber'][i]} />
            <div>
              <p>{label}</p>
              <strong>{n}</strong>{' '}
              <small>
                {total === null ? (n === 1 ? 'day' : 'days') : total ? '/ ' + total : 'est.'}
              </small>
            </div>
            <ArrowUpRight className="arrow" size={16} />
          </Link>
        ))}
      </div>
      <div className="duo">
        <Panel
          title="Today’s plan"
          action={
            <Link to="/planner" className="link">
              View planner <ArrowRight size={14} />
            </Link>
          }
        >
          <div className="between mb-3">
            <small>
              {done} of {day.goals.length} completed
            </small>
            <small>
              {duration(day.minutes)} / {duration(day.hours * 60)}
            </small>
          </div>
          <Progress value={pct(done, day.goals.length)} />
          <GoalList day={date} />
          <NextProblem day={date} />
          <div className="between mt-4">
            <button className="link" onClick={() => open('day', { day: date, add: true })}>
              <Plus size={15} />
              Add goal
            </button>
            <Link className="link" to="/a2z">
              Open A2Z planner <ArrowRight size={14} />
            </Link>
          </div>
        </Panel>
        <Weekly />
        <TrackBars />
        <div className="gridGap">
          <Upcoming />
          <Panel
            title="Recent activity"
            action={
              <Link className="link" to="/analytics">
                Analytics <ArrowRight size={14} />
              </Link>
            }
          >
            {s.events.slice(0, 4).map((e, i) => (
              <div key={i} className="row">
                <Mark track={e.kind} />
                <span className="grow">{e.title}</span>
                <small>{format(e.day)}</small>
              </div>
            ))}
            {!s.events.length && <p>Logged solves, tasks and reviews will appear here.</p>}
          </Panel>
        </div>
      </div>
      <Heatmap />
    </div>
  )
}
