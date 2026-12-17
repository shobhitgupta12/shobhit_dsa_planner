import React from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { Panel, useOS, Progress, Head, tones } from './ui'
import { Heatmap, Weekly } from './Dashboard'
import { format, finished, pct, range, shift } from '../shared/planner'
import { levels } from '../shared/data'

function Breakdown({ title, groups }) {
  return (
    <Panel title={title}>
      <div className="stack">
        {groups.map(([key, list], i) => (
          <div className="track" key={key}>
            <div className="between">
              {key}
              <small>
                {finished(list)} / {list.length}
              </small>
            </div>
            <Progress value={pct(finished(list), list.length)} color={tones[i % 6]} />
          </div>
        ))}
      </div>
    </Panel>
  )
}
export default function Analytics() {
  const { data, stats: s, date } = useOS()
  const groups = Object.entries(Object.groupBy(data.problems, (p) => p.topic))
  const levelsData = levels
    .map((level) => [level, data.problems.filter((p) => p.difficulty === level)])
    .filter(([, list]) => list.length)
  const milestones = data.projects.flatMap((p) =>
    p.tasks.filter((t) => t.type === 'Milestone').map((t) => ({ ...t, name: p.title })),
  )
  const months = [...new Set(s.days.map((d) => d.slice(0, 7)))].map((key) => {
    const days = s.days.filter((d) => d.startsWith(key))
    return {
      month: format(key + '-01', { month: 'short' }),
      Planned: days.reduce((sum, d) => sum + s.plan(d).target, 0),
      Completed: days.reduce((sum, d) => sum + s.dayStats(d).actual, 0),
    }
  })
  const recent = new Set(
    s.events.filter((e) => e.kind === 'Revision' && e.day >= shift(date, -29)).map((e) => e.day),
  )
  return (
    <div className="gridGap">
      <Head
        title="Analytics"
        sub="Personal records only. Earlier count adjustments are excluded from activity."
      />
      <div className="duo">
        <Weekly />
        <Panel title="Monthly A2Z progress">
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ left: -25 }}>
                <CartesianGrid vertical={false} stroke="#353446" />
                <XAxis dataKey="month" tick={{ fill: '#b7b4cc', fontSize: 12 }} />
                <YAxis tick={{ fill: '#b7b4cc', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: '#1b1926', border: 0 }}
                  cursor={{ fill: '#ffffff0a' }}
                />
                <Legend />
                <Bar isAnimationActive={false} dataKey="Planned" fill="#9477fb" radius={[4, 4, 0, 0]} />
                <Bar
                  isAnimationActive={false}
                  dataKey="Completed"
                  fill="#4be0c0"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
      <Heatmap />
      <div className="duo items-start">
        <Breakdown title="DSA by topic" groups={groups} />
        <div className="gridGap">
          <Breakdown title="Difficulty distribution" groups={levelsData} />
          <Breakdown title="SQL & AI engineering" groups={s.learningGroups} />
          <Panel title="Revision consistency">
            <h2 className="mb-3">{recent.size} / 30 days</h2>
            <Progress value={pct(recent.size, 30)} color="cyan" />
            <p className="mt-3">
              {s.due.filter((x) => x.due <= date).length} due now ·{' '}
              {s.events.filter((e) => e.kind === 'Revision').length} total reviews
            </p>
          </Panel>
          <Panel title="Project milestones">
            {milestones.map((m) => (
              <div className="row" key={m.id}>
                <div className="grow">
                  {m.title}
                  <p>
                    {m.name} · {m.deadline ? format(m.deadline) : 'No deadline'}
                  </p>
                </div>
                <small>{m.stage}</small>
              </div>
            ))}
            {!milestones.length && <p>Add a milestone to a project.</p>}
          </Panel>
        </div>
      </div>
    </div>
  )
}
