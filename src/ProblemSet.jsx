import './a2z.css'
import React, { useState } from 'react'
import { mergeSheet } from './sync'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, NotebookPen } from 'lucide-react'
import { sheetNumber } from '../shared/a2z'
import { format, pct, shift } from '../shared/planner'
import { useOS, CheckBox, Progress, External, Btn, Panel, Dialog, Select } from './ui'

export function completeProblem(item, date) {
  return { ...item, done: item.done ? '' : date, due: item.done ? '' : item.due || shift(date, 1) }
}

export function plannerPath(day) {
  return day ? '/a2z?day=' + day : '/a2z'
}

export function NextProblem({ day }) {
  const { stats, date } = useOS()
  const set = stats.queue.get(day)
  const next = set.items.find((p) => !p.done)
  const number = next && sheetNumber(next)
  return (
    <Link className="upNext" to={plannerPath(day)}>
      <span className="grow min-w-0">
        <small>
          {day < date ? 'A2Z history' : day === date ? 'Today’s A2Z set' : 'Planned A2Z set'} ·{' '}
          {set.completed}/{set.target}
        </small>
        <strong>
          {next
            ? (number ? '#' + number + '  ' : '') + next.title
            : day < date
              ? 'View recorded solves'
              : set.completed
                ? 'Daily target reached'
                : 'View schedule'}
        </strong>
      </span>
      <ChevronRight size={17} />
    </Link>
  )
}

export function EarlierSolves() {
  const { stats, data, save } = useOS()
  const topics = [...new Set(stats.queue.ordered.map((p) => p.topic))]
  const [topic, setTopic] = useState(stats.queue.pending[0]?.topic ?? topics[0])
  const [selection, setSelection] = useState([])
  const list = stats.queue.ordered.filter((p) => p.topic === topic)
  const overlap = Math.min(selection.length, data.settings.prior)
  return (
    <Dialog
      title="Already solved?"
      submit={'Skip ' + selection.length + ' solved'}
      onSubmit={selection.length ? () => save(mergeSheet(data, selection, overlap)) : undefined}
    >
      <p>
        Choose the problems you finished before today. They’ll count toward your progress and leave space
        for new problems today.
      </p>
      <Select label="Topic" value={topic} options={topics} onChange={setTopic} />
      <div className="stack inset max-h-72 overflow-y-auto">
        {list.map((p) => (
          <label className="inline" key={p.id}>
            <input
              type="checkbox"
              disabled={!!p.done}
              checked={!!p.done || selection.includes(p.id)}
              onChange={(e) =>
                setSelection(
                  e.target.checked ? [...selection, p.id] : selection.filter((id) => id !== p.id),
                )
              }
            />
            #{sheetNumber(p)} {p.title}
          </label>
        ))}
      </div>
      {overlap > 0 && <p>Uses {overlap} of your earlier unnamed solves.</p>}
    </Dialog>
  )
}

export function ProblemSet({ day, compact = false }) {
  const { stats, date, open, put, busy } = useOS()
  const { items, completed, target } = stats.queue.get(day)
  const next = items.find((p) => !p.done)
  const title =
    day === date
      ? 'Today’s A2Z problems'
      : format(day, { weekday: 'long', day: 'numeric', month: 'short' })
  return (
    <Panel
      className="problemSet"
      title={title}
      action={
        compact ? (
          <Link className="link" to={plannerPath(day)}>
            Full plan <ArrowRight size={14} />
          </Link>
        ) : (
          <button className="link" onClick={() => open('day', { day })}>
            Edit day
          </button>
        )
      }
    >
      <div className="between mb-3">
        <small>
          {completed} of {target} completed
        </small>
        <small>{day < date ? 'Recorded solves' : items.length - completed + ' left in this set'}</small>
      </div>
      <Progress value={pct(completed, target)} />

      {!items.length && (
        <p className="empty">
          {day < date
            ? 'No solves recorded on this day.'
            : stats.plan(day).rest
              ? 'Rest day. Unfinished problems move to your next study day.'
              : !stats.queue.pending.length
                ? 'Every tracked problem is complete.'
                : !target && stats.queue.finish && day > stats.queue.finish
                  ? 'Your plan finishes before this date. Use this day for revision.'
                  : 'No problems scheduled. Change the target in Edit day.'}
        </p>
      )}
      {items.map((p) => {
        const n = sheetNumber(p)
        return (
          <div className={'assignment' + (p === next ? ' nextAssignment' : '')} key={p.id}>
            <CheckBox
              disabled={busy || day !== date}
              label={'Solve ' + (n ? '#' + n + ' ' : '') + p.title}
              done={p.done}
              onClick={() => put('problems', completeProblem(p, date))}
            />
            <button className="problemName" onClick={() => open('study', { item: p })}>
              <strong className={p.done ? 'muted' : ''}>
                {n && <span>#{n} </span>}
                {p.title}
              </strong>
              <small>
                {p.topic} · {p.difficulty}
              </small>
            </button>
            <div className="solveLinks">
              <External href={p.url}>TUF</External>
              <External href={p.alternate}>LeetCode</External>
              <Btn
                title={'Notes for ' + p.title}
                icon={NotebookPen}
                onClick={() => open('study', { item: p })}
              />
            </div>
          </div>
        )
      })}
      {day > date && items.length > 0 && (
        <p className="mt-3">Preview only. The next set starts with the first unfinished problem.</p>
      )}
      {day === date && !next && completed > 0 && (
        <p className="mt-4">
          Daily target reached. Your next study day starts with the next unchecked entry.
        </p>
      )}
    </Panel>
  )
}
