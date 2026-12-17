import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Upload,
  Download,
  ExternalLink,
  Plus,
  Check,
  Star,
  SlidersHorizontal,
  CalendarDays,
  Pencil,
  Trash2,
  Clock,
  ChevronRight,
} from 'lucide-react'
import {
  learningSubjects,
  studyTrack,
  studyField,
  studyItem,
  problem,
  subjects,
  platforms,
  levels,
  stages,
  types,
  project,
  task,
  PROFILE,
  SHEET,
} from '../shared/data'
import { shift, nextDue, pct, finished, format, projectPct } from '../shared/planner'
import {
  useOS,
  Dialog,
  Editor,
  Field,
  External,
  Add,
  Select,
  CheckBox,
  Progress,
  Head,
  Actions,
  Btn,
  Panel,
  Mark,
  tones,
} from './ui'
import TufSync from './TufSync'
import { EarlierSolves, NextProblem, completeProblem as complete } from './ProblemSet'
import { sheetNumber } from '../shared/a2z'
import { DayEditor } from './Planner'
import { csv, download, mergeCSV } from './files'

const title = ['title', 'Title', 'text', { required: true, maxLength: 200 }]
const notes = ['notes', 'Notes', 'area']
const deadline = ['deadline', 'Deadline', 'date']
const url = (key, label) => [key, label, 'url', { placeholder: 'https://…' }]
const number = (key, label, max = 495, step = 1) => [
  key,
  label,
  'number',
  { required: true, min: 0, max, step },
]

function StudyRow({ item, review = false }) {
  const { date, put, remove, open, busy } = useOS(),
    cs = !!item.subject,
    field = studyField(item)
  const edit = () => open('study', { item })
  return (
    <div className="row">
      {review ? (
        <Mark track={studyTrack(item)} />
      ) : (
        <CheckBox
          label={item.title}
          done={item.done}
          disabled={busy}
          onClick={() => put(field, complete(item, date))}
        />
      )}
      <div className="grow min-w-0">
        <button className="entry" onClick={edit}>
          {sheetNumber(item) && <span className="sheetIndex">#{sheetNumber(item)} </span>}
          {item.title}
        </button>
        <p>
          {item.project && 'Mini project · '}
          {cs ? item.subject : item.topic + ' · ' + item.platform}
          {item.done === 'undated' ? ' · Completed without date' : ''}
          {item.due ? ' · Review ' + format(item.due) : ''}
        </p>
        {item.notes && <p className="truncate max-w-sm">{item.notes}</p>}
      </div>
      {!cs && !review && (
        <>
          <span
            className={
              'tag ' +
              ({
                Basic: 'green',
                Easy: 'green',
                Core: 'amber',
                Medium: 'amber',
                Pro: 'pink',
                Hard: 'pink',
              }[item.difficulty] || 'purple')
            }
          >
            {item.difficulty}
          </span>
          <div className="sources">
            <External href={item.url}>Open</External>
            <External href={item.alternate}>LC</External>
          </div>
        </>
      )}
      <small className="confidence">
        <Star size={13} />
        {item.confidence || '–'}/5
      </small>
      {review ? (
        <button className="secondary" onClick={() => open('review', { item })}>
          Review
        </button>
      ) : (
        <Actions edit={edit} remove={() => remove(field, item)} />
      )}
    </div>
  )
}

export function Learning() {
  const { data, stats, open, date } = useOS()
  const [params, setParams] = useSearchParams()
  const [query, search] = useState('')
  const [status, filter] = useState('All topics')
  const groups = stats.learningGroups
  const slug = (name) => name.toLowerCase().replaceAll(' ', '-')
  const [subject, items] = groups.find(([name]) => slug(name) === params.get('track')) || groups[0]
  const shown = items.filter(
    (x) =>
      (x.title + ' ' + x.notes).toLowerCase().includes(query.trim().toLowerCase()) &&
      (status === 'All topics' ||
        (status === 'Completed' && x.done) ||
        (status === 'Pending' && !x.done) ||
        (status === 'Due for review' && x.due && x.due <= date)),
  )
  const projects = shown.filter((x) => x.project)
  const exercises = shown.filter((x) => !x.project)
  return (
    <div className="gridGap">
      <Head
        title="SQL & AI engineering"
        sub="Practice interview questions and apply each track in a small project."
      >
        <Add onClick={() => open('study', { item: { ...studyItem(), subject, project: false } })}>
          Add topic
        </Add>
      </Head>
      <div className="learningLayout">
        <div className="learningRail">
          <div className="between">
            <h2>Tracks</h2>
            <small>
              {finished(data.learning)} / {data.learning.length} done
            </small>
          </div>
          {groups.map(([name, list], i) => (
            <button
              type="button"
              key={name}
              aria-pressed={name === subject}
              className="learningChoice"
              onClick={() => {
                setParams({ track: slug(name) })
                search('')
                filter('All topics')
              }}
            >
              <Mark track={name} color={tones[i]} />
              <div className="min-w-0 grow">
                <div className="between">
                  <h3>{name}</h3>
                  <small>
                    {finished(list)}/{list.length}
                  </small>
                </div>
                <Progress value={pct(finished(list), list.length)} color={tones[i]} />
              </div>
            </button>
          ))}
        </div>
        <Panel
          title={subject}
          action={
            <small>
              {finished(items)} of {items.length} completed
            </small>
          }
        >
          <div className="filters">
            <input
              type="search"
              aria-label="Search topics or notes"
              name="learning-search"
              autoComplete="off"
              placeholder="Search topics or notes…"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <Select
              label="Topic status"
              value={status}
              onChange={filter}
              options={['All topics', 'Pending', 'Completed', 'Due for review']}
            />
          </div>
          {projects.map((x) => (
            <div className="learningProject" key={x.id}>
              <StudyRow item={x} />
            </div>
          ))}
          {exercises.map((x) => (
            <StudyRow key={x.id} item={x} />
          ))}
          {!shown.length && (
            <p className="empty">
              {items.length
                ? 'No matches. Try another search or status.'
                : 'Add a topic to start this track.'}
            </p>
          )}
        </Panel>
      </div>
    </div>
  )
}
export function Study({ cs }) {
  const { data, stats, open, profile, refresh, date } = useOS()
  const [params, setParams] = useSearchParams()
  const sub = Number(params.get('subject')) || 0
  const [q, search] = useState(''),
    [topic, setTopic] = useState('All topics'),
    [difficulty, setDiff] = useState('All levels'),
    [status, setStatus] = useState('All statuses'),
    [platform, setPlatform] = useState('All platforms'),
    [limit, more] = useState(30)
  const all = cs ? stats.tracks[sub] || [] : data.problems
  const linked = !cs && params.get('lc') === '1'
  const results = all.filter(
    (i) =>
      (!linked || i.alternate?.includes('leetcode.com/')) &&
      [i.title, i.notes, i.topic].join(' ').toLowerCase().includes(q.toLowerCase()) &&
      (cs ||
        ((topic === 'All topics' || topic === i.topic) &&
          (platform === 'All platforms' || platform === i.platform) &&
          (difficulty === 'All levels' || difficulty === i.difficulty))) &&
      (status === 'All statuses' || (status === 'Completed') === !!i.done),
  )
  return (
    <div className="gridGap">
      <Head
        title={cs ? 'Core CS' : 'DSA tracker'}
        sub={
          cs
            ? 'Mark a topic ready when you can explain it in an interview.'
            : 'One record per sheet entry, with linked practice sources.'
        }
      >
        {!cs && (
          <>
            <button className="secondary" onClick={() => open('import')}>
              <Upload size={15} />
              Import
            </button>
            <button className="secondary" onClick={() => download('problems.csv', csv(data))}>
              <Download size={15} />
              CSV
            </button>
          </>
        )}
        <Add
          onClick={() =>
            open('study', { item: cs ? { ...studyItem(), subject: subjects[sub] } : problem() })
          }
        >
          {cs ? 'Add topic' : 'Add problem'}
        </Add>
      </Head>
      {cs ? (
        <div className="metrics">
          {subjects.map((name, i) => (
            <button
              key={name}
              className={'metric ' + (i === sub ? 'selected' : '')}
              onClick={() => setParams({ subject: i })}
            >
              <div className="w-full">
                <h3>{name}</h3>
                <p className="my-2">
                  {finished(stats.tracks[i])} / {stats.tracks[i].length} ready
                </p>
                <Progress
                  value={pct(finished(stats.tracks[i]), stats.tracks[i].length)}
                  color={tones[i]}
                />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="two">
          <Panel
            title={'Striver A2Z · ' + stats.solved + ' / 495'}
            action={<External href={SHEET}>Sheet</External>}
          >
            <Progress value={pct(stats.solved, 495)} />
            <NextProblem day={date} />
            <p className="my-3">
              {stats.remaining} remaining · {data.settings.prior} earlier entries without titles
            </p>
            <button className="link" onClick={() => open('counts')}>
              Adjust progress
            </button>
          </Panel>
          <Panel title="Take U Forward" action={<External href={PROFILE}>TUF profile</External>}>
            <p aria-live="polite">
              {profile?.tuf?.solved ?? '~' + data.settings.tuf} TUF ·{' '}
              {profile?.leetcode?.solved ?? '~' + data.settings.leet} LeetCode
            </p>
            <p className="my-2">
              {!profile
                ? 'Refreshing…'
                : profile.stale
                  ? 'Refresh failed. Showing earlier counts.'
                  : profile.updated
                    ? 'Synced ' + new Date(profile.updated).toLocaleString()
                    : 'Starting estimates'}
            </p>
            <div className="flex items-center gap-3 flex-wrap">
              <button className="secondary" onClick={() => open('tuf')}>
                Sync from TUF
              </button>
              <button className="link" onClick={refresh}>
                Refresh totals
              </button>
            </div>
            <p className="mt-2">
              The public profile shows totals. Sync your signed-in sheet to check individual rows.
            </p>
          </Panel>
        </div>
      )}
      <Panel>
        <div className="filters">
          <input
            name="search"
            aria-label="Search entries"
            type="search"
            placeholder={cs ? 'Search topics or notes' : 'Search problems or notes'}
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          {!cs && (
            <>
              <Select
                label="Topic"
                value={topic}
                onChange={setTopic}
                options={['All topics', ...new Set(all.map((i) => i.topic))]}
              />
              <Select
                label="Difficulty"
                value={difficulty}
                onChange={setDiff}
                options={['All levels', ...levels]}
              />
              <Select
                label="Platform"
                value={platform}
                onChange={setPlatform}
                options={['All platforms', ...platforms]}
              />
            </>
          )}
          <Select
            label="Status"
            value={status}
            onChange={setStatus}
            options={['All statuses', 'Completed', 'Pending']}
          />
        </div>
        {!cs && (
          <label className="inline mt-4">
            <input
              type="checkbox"
              checked={linked}
              onChange={() => setParams(linked ? {} : { lc: 1 })}
            />
            Only entries with LeetCode links
          </label>
        )}
        <div className="between my-4">
          <small>
            {results.length} entries · {finished(results)} completed
          </small>
          <Link className="link" to="/analytics">
            View analytics <ChevronRight size={14} />
          </Link>
        </div>
        {results.slice(0, limit).map((i) => (
          <StudyRow item={i} key={i.id} />
        ))}
        {!results.length && <p className="empty">No matches. Try another filter.</p>}
        {results.length > limit && (
          <button className="secondary mt-4" onClick={() => more(limit + 50)}>
            Show more
          </button>
        )}
      </Panel>
    </div>
  )
}
export function Revisions() {
  const { stats, date, open } = useOS()
  return (
    <div className="gridGap">
      <Head
        title="Revisions"
        sub="Your first review is scheduled one day after completion. Rate recall to adjust the next interval."
      />
      {['Due now', 'Upcoming'].map((title, i) => {
        const rows = stats.due.filter((x) => x.due > date === !!i)
        return (
          <Panel key={title} title={title + ' · ' + rows.length}>
            {rows.map((x) => (
              <StudyRow item={x} key={x.id} review />
            ))}
            {!rows.length && <p>No reviews in this queue.</p>}
          </Panel>
        )
      })}
      <Panel title="Review history">
        {stats.events
          .filter((e) => e.kind === 'Revision')
          .slice(0, 30)
          .map((e, i) => (
            <div className="row" key={i}>
              <span>{e.title}</span>
              <small>{format(e.day)}</small>
            </div>
          ))}
        <p>Edit an entry to correct a review date or remove it.</p>
      </Panel>
    </div>
  )
}
function withStage(t, stage, date) {
  return { ...t, stage, done: stage === 'Done' ? t.done || date : '' }
}
export function Projects() {
  const { data, open, put, date, remove } = useOS()
  const [active, pick] = useState('')
  const p = data.projects.find((x) => x.id === active) || data.projects[0]
  function change(t, next) {
    put('projects', { ...p, tasks: p.tasks.map((x) => (x.id === t.id ? withStage(x, next, date) : x)) })
  }
  return (
    <div className="gridGap">
      <Head
        title="MERN projects"
        sub="Starter checklists are editable. Each completed card counts equally."
      >
        <Add onClick={() => open('project', { item: project() })}>New project</Add>
      </Head>
      <div className="projectGrid">
        {data.projects.map((x) => (
          <button
            className={'panel text-left ' + (p === x ? 'selected' : '')}
            key={x.id}
            onClick={() => pick(x.id)}
          >
            <h3>{x.title}</h3>
            <p className="my-3">
              {finished(x.tasks)} / {x.tasks.length} done · {projectPct(x)}%
            </p>
            <Progress value={projectPct(x)} color="cyan" />
          </button>
        ))}
      </div>
      {p && (
        <>
          <Panel
            title={p.title}
            action={
              <Actions edit={() => open('project', { item: p })} remove={() => remove('projects', p)} />
            }
          >
            <p>{p.tech}</p>
            <p className="my-2 whitespace-pre-line">{p.notes}</p>
            <div className="flex gap-4 flex-wrap">
              <External href={p.github}>GitHub</External>
              <External href={p.demo}>Live demo</External>
              {p.deadline && <small>Due {format(p.deadline)}</small>}
            </div>
          </Panel>
          <div className="between">
            <h2>Project board</h2>
            <Add onClick={() => open('task', { p, item: task() })}>Add card</Add>
          </div>
          <div className="board">
            {stages.map((stage) => (
              <Panel key={stage} title={stage}>
                <div className="stack">
                  {p.tasks
                    .filter((t) => t.stage === stage)
                    .map((t) => (
                      <article className="inset" key={t.id}>
                        <div className="between">
                          <span className={'tag ' + tones[types.indexOf(t.type)]}>{t.type}</span>
                          <Actions
                            edit={() => open('task', { p, item: t })}
                            remove={() =>
                              remove('tasks', t, () =>
                                put('projects', { ...p, tasks: p.tasks.filter((x) => x.id !== t.id) }),
                              )
                            }
                          />
                        </div>
                        <div className="flex gap-2 items-center my-3">
                          <CheckBox
                            label={t.title}
                            done={t.done}
                            onClick={() => change(t, t.done ? 'To do' : 'Done')}
                          />
                          <h3>{t.title}</h3>
                        </div>
                        {t.deadline && <p className="mb-2">Due {format(t.deadline)}</p>}
                        <Select
                          label="Move card"
                          value={stage}
                          options={stages}
                          onChange={(v) => change(t, v)}
                        />
                      </article>
                    ))}
                </div>
              </Panel>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
export function SettingsPage() {
  const { open, data, date, signOut, busy } = useOS()
  return (
    <div className="gridGap">
      <Head title="Settings" sub="Shobhit Gupta · Personal workspace">
        {signOut && (
          <button className="secondary" disabled={busy} onClick={signOut}>
            Sign out
          </button>
        )}
      </Head>
      <Panel title="Starting progress">
        <p>Starter estimates and historic A2Z credit can be corrected independently.</p>
        <button className="secondary mt-4" onClick={() => open('counts')}>
          Adjust progress
        </button>
      </Panel>
      <Panel title="Default study hours">
        <p>
          Changes apply to automatically generated days. Individual saved plans keep their own settings.
        </p>
        <button className="secondary mt-4" onClick={() => open('hours')}>
          Edit schedule
        </button>
      </Panel>
      <Panel title="Backup and restore">
        <p>Save a complete JSON copy, including notes, projects, study plans and reviews.</p>
        <div className="flex flex-wrap gap-3 mt-4">
          <button
            className="primary"
            onClick={() => download('prepos-' + date + '.json', JSON.stringify(data, null, 2))}
          >
            Download backup
          </button>
          <button className="secondary" onClick={() => open('restore')}>
            Restore JSON
          </button>
        </div>
      </Panel>
    </div>
  )
}
function FileDialog({ restore }) {
  const { data, save, open, fail } = useOS()
  async function handle(e) {
    const file = e.target.files[0]
    if (!file) return
    try {
      if (file.size > 8000000) throw Error('Choose a file under 8 MB.')
      const text = await file.text()
      if (restore) {
        const payload = JSON.parse(text)
        open('confirm', {
          title: 'Replace the entire workspace?',
          detail:
            'Restore ' +
            file.name +
            ' and overwrite current entries and their history. Download a backup first if needed.',
          submit: 'Restore backup',
          action: () => save(payload),
        })
      } else {
        const { list, count, added } = mergeCSV(text, data.problems)
        open('confirm', {
          title: 'Import ' + count + ' entries?',
          detail:
            added +
            ' new · ' +
            (count - added) +
            ' matching records will be updated. Check earlier credit after importing historical solves.',
          submit: 'Import CSV',
          action: () => save({ ...data, problems: list }),
        })
      }
    } catch (err) {
      fail(err.message)
    }
    e.target.value = ''
  }
  return (
    <Dialog title={restore ? 'Restore backup' : 'Import problems'}>
      {!restore && (
        <p>
          Include a title column. Optional columns include topic, platform, difficulty, url, done
          (YYYY-MM-DD or yes), confidence, notes and due. Export CSV for the full format. Matching titles
          and links update existing entries.
        </p>
      )}
      <input
        aria-label="Choose file"
        type="file"
        accept={restore ? '.json' : '.csv'}
        onChange={handle}
      />
    </Dialog>
  )
}
function QuickLog() {
  const { data, open, date, put, stats } = useOS()
  const pendingQueue = stats.queue.pending
  const [q, search] = useState('')
  const options = (
    q ? data.problems : [...pendingQueue, ...data.problems.filter((p) => p.platform !== platforms[0])]
  )
    .filter((x) => !x.done && x.title.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 6)
  return (
    <Dialog title="Log progress">
      <div className="two">
        {[
          [
            'DSA',
            'Add problem',
            () => open('study', { item: { ...problem(), done: date, due: shift(date, 1) } }),
          ],
          ['Study', 'Study goal', () => open('day', { day: date, add: true })],
        ].map(([track, label, act]) => (
          <button type="button" className="secondary" key={label} onClick={act}>
            <Mark track={track} />
            {label}
          </button>
        ))}
      </div>
      <div className="two">
        <Link className="secondary" to="/projects">
          <Mark track="MERN" />
          Project task
        </Link>
        <Link className="secondary" to="/cs">
          <Mark track="Core CS" />
          CS topic
        </Link>
      </div>
      <Link className="secondary" to="/sql-ai">
        <Mark track="AI engineering" />
        SQL & AI topic
      </Link>
      <label>
        Mark a problem solved today
        <input
          placeholder="Search your problem list…"
          name="problem-query"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div>
        {options.map((x) => (
          <button
            className="row w-full"
            type="button"
            key={x.id}
            onClick={() => put('problems', complete(x, date))}
          >
            <span className="grow">
              {x.title}
              <small className="block">{x.topic}</small>
            </span>
            <Check size={17} />
          </button>
        ))}
        {!options.length && <p>No unsolved matches. Add a problem above.</p>}
      </div>
    </Dialog>
  )
}
export function Modal() {
  const {
    modal: { type, item, p },
    put,
    data,
    save,
    date,
    stats,
  } = useOS()
  switch (type) {
    case 'tuf':
      return <TufSync />
    case 'log':
      return <QuickLog />
    case 'day':
      return <DayEditor />
    case 'restore':
    case 'import':
      return <FileDialog restore={type === 'restore'} />
    case 'counts':
      return (
        <Editor
          initial={data.settings}
          title="Adjust starting progress"
          fields={[
            number('prior', 'Earlier A2Z entries without titles'),
            number('tuf', 'Estimated TUF total', 100000),
            number('leet', 'Estimated LeetCode total', 100000),
          ]}
          onSave={(s) => save(s, 'settings')}
        >
          {(s) => (
            <p>
              Sheet total after adjustment · {stats.solved - data.settings.prior + Number(s.prior)} /
              495. When identifying earlier solves, subtract them from this credit. Platform estimates
              never add to it.
            </p>
          )}
        </Editor>
      )
    case 'earlier':
      return <EarlierSolves />
    case 'pace':
      return (
        <Editor
          title="A2Z targets"
          initial={stats.queue.pace}
          fields={[
            number('vacation', 'Vacation weekday'),
            number('weekend', 'Weekend · Saturday and Sunday'),
            number('college', 'College weekday'),
          ]}
          onSave={(pace) => save({ ...data.settings, pace }, 'settings')}
        >
          {() => (
            <p>
              Set problems per day. The weekend target applies during both vacation and college. Short
              days reduce the target. Rest days and custom day plans take priority.
            </p>
          )}
        </Editor>
      )
    case 'hours':
      return (
        <Editor
          title="Default schedule"
          initial={{ rotateCourses: true, ...data.settings }}
          fields={[
            ['rotateCourses', 'Rotate college subjects during weekday revision from 12 Jan', 'checkbox'],
            number('sprintHours', 'Vacation hours per day', 24, 0.25),
            number('weekdayHours', 'College weekday hours', 24, 0.25),
            number('weekendHours', 'College weekend hours', 24, 0.25),
            number('sprintGoal', 'Cumulative A2Z goal by 11 Jan'),
          ]}
          onSave={(s) => save(s, 'settings')}
        />
      )
    case 'project':
      return (
        <Editor
          title="MERN project"
          initial={item}
          fields={[
            title,
            ['tech', 'Technologies'],
            url('github', 'GitHub'),
            url('demo', 'Live demo'),
            deadline,
            notes,
          ]}
          onSave={(x) => put('projects', x)}
        />
      )
    case 'task':
      return (
        <Editor
          title="Project card"
          initial={item}
          fields={[title, ['type', 'Type', types], ['stage', 'Column', stages], deadline]}
          onSave={(x) =>
            put('projects', {
              ...p,
              tasks: [...p.tasks.filter((t) => t.id !== x.id), withStage(x, x.stage, date)],
            })
          }
        />
      )
    case 'review':
      return (
        <Editor
          title={item.title}
          initial={{ ...item, confidence: item.confidence || 3 }}
          fields={[
            ['confidence', 'Recall confidence (1–5)', 'number', { min: 1, max: 5, required: true }],
            notes,
          ]}
          submit="Complete review"
          onSave={(v) =>
            put(studyField(v), {
              ...v,
              reviews: [...v.reviews, date],
              due: nextDue(date, v.reviews.length + 1, v.confidence),
            })
          }
        >
          {(v) => <p>Next review · {format(nextDue(date, v.reviews.length + 1, v.confidence))}</p>}
        </Editor>
      )
    case 'study': {
      const cs = !!item.subject,
        field = studyField(item)
      return (
        <Editor
          initial={item}
          title={field === 'learning' ? 'SQL & AI topic' : cs ? 'Core CS topic' : 'DSA problem'}
          fields={[
            title,
            ...(field === 'learning'
              ? [
                  ['subject', 'Track', learningSubjects],
                  ['project', 'Mini project', 'checkbox'],
                ]
              : cs
                ? [['subject', 'Subject', subjects]]
                : [
                    ['topic', 'Topic', 'text', { required: true }],
                    ['platform', 'Platform', platforms],
                    ['difficulty', 'Difficulty', levels],
                    url('url', 'Problem URL'),
                    url('alternate', 'Alternate practice link'),
                  ]),
            [
              'done',
              cs
                ? 'Interview-ready date'
                : item.done === 'undated'
                  ? 'Solved date (already complete, date unknown)'
                  : 'Solved date',
              'date',
              { max: date },
            ],
            number('confidence', 'Confidence (0 unrated, 5 high)', 5),
            ['due', 'Next revision', 'date'],
            notes,
          ]}
          onSave={(v) =>
            put(field, v.done && !item.done && !v.due ? { ...v, due: shift(v.done, 1) } : v)
          }
        >
          {(v, set) => (
            <>
              {v.reviews.map((d, i) => (
                <div className="flex items-end" key={i}>
                  <label>
                    Reviewed
                    <input
                      type="date"
                      value={d}
                      required
                      max={date}
                      onChange={(e) =>
                        set({ ...v, reviews: v.reviews.map((r, j) => (j === i ? e.target.value : r)) })
                      }
                    />
                  </label>
                  <Btn
                    title="Remove review"
                    icon={Trash2}
                    onClick={() => set({ ...v, reviews: v.reviews.filter((_, j) => j !== i) })}
                  />
                </div>
              ))}
              <button
                className="link"
                type="button"
                onClick={() => set({ ...v, reviews: [...v.reviews, date] })}
              >
                + Add earlier review
              </button>
            </>
          )}
        </Editor>
      )
    }
  }
}
