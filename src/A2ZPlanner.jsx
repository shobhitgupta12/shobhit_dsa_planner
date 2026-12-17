import React from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, SlidersHorizontal, ArrowRight, CalendarRange } from 'lucide-react'
import { Head, Panel, Progress, useOS, Btn } from './ui'
import { START, SPRINT, END, courseByCode } from '../shared/data'
import { format, shift, range, pct, weekday } from '../shared/planner'
import { dayType, sheetNumber } from '../shared/a2z'
import { ProblemSet } from './ProblemSet'

function numbers(items) {
  const groups = []
  for (const item of items) {
    const number = sheetNumber(item)
    if (!number) continue
    const prev = groups.at(-1)
    if (prev && prev.end + 1 === number) prev.end = number
    else groups.push({ start: number, end: number })
  }
  return groups.map(({ start, end }) => '#' + start + (start === end ? '' : '–' + end)).join(', ')
}
const longDate = (d) => format(d, { day: 'numeric', month: 'short', year: 'numeric' })
export default function A2ZPlanner() {
  const { stats: s, date, open } = useOS()
  const q = s.queue
  const [params, change] = useSearchParams()
  const day = s.days.includes(params.get('day'))
    ? params.get('day')
    : date < START
      ? START
      : date > END
        ? END
        : date
  const choose = (d) => change(d === date ? {} : { day: d })
  const days = range(shift(day, -weekday(day)), 7)
  const monthGroups = Object.groupBy(q.schedule, (x) => x.day.slice(0, 7))
  const shortfall = q.unscheduled.length
  const classes = s.dayStats(day).goals.filter((g) => courseByCode.has(g.track))
  const solved = q.ordered.length - q.pending.length
  return (
    <div className="gridGap">
      <Head
        title="A2Z daily planner"
        sub="Start with Sorting and work through Striver’s sheet in order."
      >
        <button className="secondary" onClick={() => open('earlier')}>
          Already solved?
        </button>
        <button className="primary" onClick={() => open('pace')}>
          <SlidersHorizontal size={16} />
          Edit targets
        </button>
      </Head>
      <div className="queueColumns">
        <div className="gridGap">
          <div className="queueWeek">
            <div className="between mb-3">
              <div className="flex items-center gap-2">
                <Btn
                  icon={ChevronLeft}
                  title="Previous week"
                  disabled={days[0] <= START}
                  onClick={() => choose([START, shift(day, -7)].sort().at(-1))}
                />
                <h2>{format(day, { month: 'long', year: 'numeric' })}</h2>
                <Btn
                  icon={ChevronRight}
                  title="Next week"
                  disabled={days[6] >= END}
                  onClick={() => choose([END, shift(day, 7)].sort()[0])}
                />
              </div>
              <button className="link" onClick={() => change({})}>
                Today
              </button>
            </div>
            <div className="queueDates">
              {days.map((d) => {
                const set = q.get(d)
                return (
                  <button
                    key={d}
                    aria-label={longDate(d)}
                    disabled={d < START || d > END}
                    aria-pressed={day === d}
                    onClick={() => choose(d)}
                  >
                    <small>{format(d, { weekday: 'short' })}</small>
                    <strong>{Number(d.slice(-2))}</strong>
                    <span>
                      {d < START || d > END
                        ? '—'
                        : s.plan(d).rest
                          ? 'Rest'
                          : d <= date
                            ? set.completed + '/' + set.target
                            : set.target + ' Q'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          <ProblemSet day={day} />
          <Link className="upNext" to={day === date ? '/planner' : '/planner?day=' + day}>
            <span className="grow min-w-0">
              <small>College subjects · {format(day)}</small>
              <strong>
                {classes.length
                  ? classes.map((g) => (g.done ? '✓ ' : '') + g.track + ' · ' + g.title).join(' / ')
                  : 'Plan your four electives'}
              </strong>
            </span>
            <ChevronRight size={17} />
          </Link>
        </div>
        <div className="gridGap">
          <Panel title="Daily targets">
            <div className="paceTable">
              {Object.entries({
                vacation: 'Vacation weekday',
                weekend: 'Weekend',
                college: 'College weekday',
              }).map(([key, label]) => (
                <div key={key} className={'between ' + (key === dayType(day) ? 'activePace' : '')}>
                  <span>{label}</span>
                  <strong>{q.pace[key]}</strong>
                </div>
              ))}
            </div>
            <p>
              Vacation runs through {longDate(SPRINT)}. Weekends always use the Saturday and Sunday
              target.
            </p>
          </Panel>
          <Panel title="From Sorting onward">
            <div className="between mb-3">
              <strong>
                {solved} / {q.ordered.length} solved
              </strong>
              <small>{q.pending.length} left</small>
            </div>
            <Progress value={pct(solved, q.ordered.length)} />
            <p className="mt-4">
              {!q.pending.length
                ? 'All done!'
                : shortfall
                  ? shortfall +
                    ' problems won’t fit before ' +
                    longDate(END) +
                    '. Increase a target to fit them in.'
                  : 'Estimated finish · ' + longDate(q.finish)}
            </p>
            <p className="mt-2">Unfinished problems roll over to your next study day.</p>
            <Link className="link mt-4" to="/dsa">
              Full checklist <ArrowRight size={14} />
            </Link>
          </Panel>
          <Panel title="Coming up" action={<CalendarRange size={18} />}>
            {q.schedule
              .filter((x) => x.day > day)
              .slice(0, 4)
              .map((set) => (
                <button key={set.day} className="between forecast" onClick={() => choose(set.day)}>
                  <small>{format(set.day, { weekday: 'short', day: 'numeric', month: 'short' })}</small>
                  <strong>{numbers(set.items)}</strong>
                  <ChevronRight size={14} />
                </button>
              ))}
            {!q.schedule.some((x) => x.day > day) && <p>No later sets scheduled.</p>}
          </Panel>
        </div>
      </div>
      <Panel title="Full schedule" action={<small>Choose a date to view its problems</small>}>
        {Object.entries(monthGroups).map(([month, sets]) => (
          <details key={month} className="scheduleMonth">
            <summary>
              {format(month + '-01', { month: 'long', year: 'numeric' })} ·{' '}
              {sets.reduce((n, set) => n + set.items.filter((p) => !p.done).length, 0)} remaining
            </summary>
            {sets.map((set) => (
              <button className="forecast between" key={set.day} onClick={() => choose(set.day)}>
                <small>{format(set.day, { weekday: 'short', day: 'numeric', month: 'short' })}</small>
                <strong>{numbers(set.items)}</strong>
                <small>{[...new Set(set.items.map((x) => x.topic))].join(' / ')}</small>
                <ChevronRight size={15} />
              </button>
            ))}
          </details>
        ))}
        {!q.schedule.length && (
          <p>
            {q.pending.length
              ? 'No sets scheduled. Edit your targets or study hours.'
              : 'All tracked problems are complete.'}
          </p>
        )}
        {shortfall > 0 && <p className="mt-4 warn">Unassigned · {numbers(q.unscheduled)}</p>}
      </Panel>
    </div>
  )
}
