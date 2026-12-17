import { test } from 'node:test'
import assert from 'node:assert/strict'
import { starter } from '../server/seed.js'
import { workspace } from '../server/schema.js'
import { overview, nextDue, shift, projectPct } from '../shared/planner.js'
import { START, END, SPRINT, problem } from '../shared/data.js'
import { mergeCSV, csv } from '../src/files.js'

test('learning tracks extend backups and reviews without changing the roadmap', () => {
  const { learning, ...old } = starter()
  old.topics[0].notes = 'Keep this'
  const data = workspace.parse(old)
  assert.equal(data.topics[0].notes, 'Keep this')
  assert.deepEqual(data.learning, learning)
  assert.deepEqual(workspace.parse({ ...old, learning: [] }).learning, [])
  const before = overview(old, START)
  data.learning[0].done = START
  data.learning[0].due = shift(START, 1)
  const s = overview(data, START)
  assert.equal(s.learningGroups.length, 5)
  for (const [, items] of s.learningGroups) {
    assert.equal(items.length, 12)
    assert.equal(items.filter((x) => x.project).length, 1)
  }
  assert.equal(s.due[0].subject, 'SQL')
  assert.equal(s.events[0].kind, 'SQL')
  assert.equal(s.streak, 1)
  assert.equal(s.overall, before.overall)
  assert.deepEqual(s.plan(START), before.plan(START))
})
test('published syllabus starts with no assumed completion', () => {
  const data = workspace.parse(starter())
  assert.equal(data.problems.length, 495)
  assert.equal(data.topics.length, 64)
  const s = overview(data, START)
  assert.equal(s.solved, 0)
  assert.equal(s.overall, 0)
  assert.equal(s.streak, 0)
  assert.equal(s.days.length, 183)
  assert.ok([5, 6].includes(s.plan(START).target))
  for (const day of s.days.filter((d) => d <= SPRINT))
    assert.deepEqual(
      s.plan(day).goals.map((g) => g.minutes),
      [120, 90, 150],
    )
  assert.deepEqual(
    s.plan(START, 8).goals.map((g) => g.minutes),
    [120, 90, 270],
  )
  assert.equal(s.plan(shift(SPRINT, 1)).hours, 3)
  assert.equal(s.plan('2027-01-16').hours, 5)
  assert.equal(s.plan(END).hours, 3)
})
test('adjustment and actual counts stay separate, targets adapt to lost days', () => {
  const data = starter()
  data.settings.prior = 80
  const d = '2027-05-17'
  const before = overview(data, d)
  assert.equal(before.remaining, 415)
  data.plans = [{ ...before.plan(d), rest: true, target: 0, goals: [] }]
  data.problems[0].done = shift(d, -1)
  data.problems[1].done = shift(d, -2)
  const s = overview(data, d)
  assert.equal(s.remaining, 413)
  assert.equal(s.active, before.active - 1)
  assert.ok(s.daily > before.daily)
  assert.equal(s.streak, 2)
  assert.equal(s.plan(d).target, 0)
  assert.ok(s.projection > END)
  assert.equal(overview(data, shift(END, 1)).active, 0)
})
test('scheduled reviews, project completion and validation', () => {
  const data = starter()
  assert.equal(nextDue(START, 1, 4), '2026-12-20')
  assert.equal(nextDue(START, 4, 1), '2026-12-18')
  const p = data.projects[0]
  p.tasks[0].done = START
  assert.equal(projectPct(p), 17)
  assert.equal(workspace.safeParse(data).success, false)
  p.tasks[0].stage = 'Done'
  assert.ok(workspace.safeParse(data).success)
  data.problems.push({ ...problem(), title: 'Two-Sum' })
  assert.equal(workspace.safeParse(data).success, false)
  data.problems.pop()
  p.github = 'javascript:alert(1)'
  assert.equal(workspace.safeParse(data).success, false)
})
test('CSV round trip and alternate LeetCode link matching', () => {
  const d = starter()
  d.problems[0].notes = 'Line one, "quoted"\nnext line'
  assert.deepEqual(mergeCSV(csv(d), d.problems).list, d.problems)
  const r = mergeCSV(
    'title,url,done\nPair sum,https://leetcode.com/problems/two-sum/description/,2026-12-17',
    d.problems,
  )
  assert.equal(r.added, 0)
  assert.equal(overview({ ...d, problems: r.list }, START).solved, 1)
  assert.throws(() => mergeCSV('title\nTwo Sum\nTwo Sum', d.problems), /Duplicate/)
})
