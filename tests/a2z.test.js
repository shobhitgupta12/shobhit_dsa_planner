import { test } from 'node:test'
import assert from 'node:assert/strict'
import { starter } from '../server/seed.js'
import { workspace } from '../server/schema.js'
import { overview, shift } from '../shared/planner.js'
import { sheetNumber } from '../shared/a2z.js'
import { START, SPRINT, END } from '../shared/data.js'
const ids = (set) => set.items.map(sheetNumber)
test('Sorting through the last problem occur once in order, with distinct types of day', () => {
  const d = workspace.parse(starter())
  d.problems.reverse()
  const q = overview(d, START).queue
  assert.deepEqual(ids(q.get(START)), [84, 85, 86, 87, 88, 89])
  assert.equal(q.get(START).items[0].title, 'Selection Sort')
  assert.equal(q.get('2026-12-19').target, 7)
  assert.equal(q.get('2026-12-20').target, 7)
  assert.equal(q.get(SPRINT).target, 6)
  assert.equal(q.get(shift(SPRINT, 1)).target, 2)
  assert.equal(q.get('2027-01-16').target, 7)
  assert.deepEqual(
    q.schedule.flatMap(ids),
    Array.from({ length: 412 }, (_, i) => 84 + i),
  )
  assert.equal(q.unscheduled.length, 0)
  assert.equal(q.schedule.at(-1).day, q.finish)
  assert.equal(q.get(END).target, 0)
})
test('previous solves, beginner entries and today’s completions are distinct', () => {
  const d = starter()
  d.problems[0].done = START
  d.problems[83].done = d.problems[84].done = 'undated'
  let q = overview(d, START).queue
  assert.deepEqual(ids(q.get(START)), [86, 87, 88, 89, 90, 91])
  assert.equal(q.get(START).completed, 0)
  d.problems[86].done = START
  q = overview(d, START).queue
  assert.deepEqual(ids(q.get(START)), [86, 87, 88, 89, 90, 91])
  assert.equal(q.get(START).completed, 1)
  const tomorrow = shift(START, 1)
  assert.equal(ids(q.get(tomorrow))[0], 92)
  const after = overview(d, tomorrow).queue
  assert.deepEqual(ids(after.get(START)), [87])
  assert.deepEqual(ids(after.get(tomorrow)), [86, 88, 89, 90, 91, 92])
})
test('editable targets respect short days, rest days, daily overrides and limits', () => {
  const d = starter()
  d.settings.pace = { vacation: 4, college: 1, weekend: 5 }
  d.settings.sprintHours = 4.75
  const s = overview(workspace.parse(d), START)
  assert.equal(s.plan(START).target, 2)
  const next = shift(START, 1)
  d.plans = [
    { ...s.plan(START), rest: true },
    { ...s.plan(next), target: 3 },
  ]
  const q = overview(d, START).queue
  assert.deepEqual(ids(q.get(START)), [])
  assert.deepEqual(ids(q.get(next)), [84, 85, 86])
  assert.equal(q.get('2027-01-12').target, 1)
  assert.equal(q.get('2027-01-16').target, 5)
  assert.ok(q.unscheduled.length)
  d.settings.pace.college = -1
  assert.equal(workspace.safeParse(d).success, false)
})
