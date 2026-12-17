import { test } from 'node:test'
import assert from 'node:assert/strict'
import { starter } from '../server/seed.js'
import { workspace } from '../server/schema.js'
import { overview } from '../shared/planner.js'
import { START, SPRINT, courses } from '../shared/data.js'

test('weekday electives use the revision slot without changing other goals, hours, or A2Z pace', () => {
  const d = starter()
  const stats = overview(d, START)
  assert.equal(
    courses.reduce((sum, c) => sum + c.credits, 0),
    15,
  )
  const days = ['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-18']
  assert.deepEqual(
    days.map((day) => stats.plan(day).goals.at(-1).track),
    ['CEE107', 'CEE115', 'MHN404', 'CH6004', 'CEE107'],
  )
  assert.equal(stats.plan(SPRINT).goals.length, 3)
  assert.equal(stats.plan('2027-01-16').goals.at(-1).track, 'Revision')
  assert.equal(stats.plan('2027-01-17').goals.at(-1).title, 'Weekly review and catch-up')
  const course = stats.plan(days[0])
  assert.equal(course.goals.at(-1).minutes, 15)
  assert.equal(
    course.goals.reduce((n, g) => n + g.minutes, 0),
    180,
  )
  const savedPlans = days.map((day) => stats.plan(day))
  d.settings.rotateCourses = false
  const disabled = overview(d, START)
  assert.equal(disabled.plan(days[0]).goals.at(-1).track, 'Revision')
  assert.deepEqual(disabled.plan(days[0]).goals.slice(0, 3), course.goals.slice(0, 3))
  assert.deepEqual(disabled.queue.schedule, stats.queue.schedule)
  d.plans = savedPlans
  d.plans[0].goals.at(-1).done = true
  const withSaved = overview(workspace.parse(d), days[0])
  assert.equal(withSaved.dayStats(days[0]).minutes, 15)
  assert.equal(withSaved.plan(days[0]).goals.at(-1).title, courses[0].name)
  assert.equal(withSaved.plan('2027-01-19').goals.at(-1).track, 'Revision')
})
