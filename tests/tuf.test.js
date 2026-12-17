import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSheet } from '../tuf-sync/reader.js'
import { matchSheet, mergeSheet } from '../src/sync.js'
import { starter } from '../server/seed.js'
import { workspace } from '../server/schema.js'
import { START } from '../shared/data.js'
import { overview } from '../shared/planner.js'
import { csv, mergeCSV } from '../src/files.js'

function fixture() {
  const link = { layoutType: 'practice', subjectSlug: 'strivers-a2z-dsa-sheet', category: 'patterns' }
  const sheet = {
    fields: [['type', 'id', 'label', 'status', 'redirectTo']],
    rows: [
      [0, 'item', 401, 'Pattern 1', 'solved', { ...link, itemSlug: 'pattern-1' }],
      [0, 'item', 402, 'Pattern 2', 'unsolved', { ...link, itemSlug: 'pattern-2' }],
      [0, 'item', 403, 'Pattern 3', 'attempted', { ...link, itemSlug: 'pattern-3' }],
      [0, 'item', 17136, 'Breaking The Myth', 'completed', { ...link, layoutType: 'learning' }],
      [0, 'item', 9, 'Unknown', 'solved', { ...link, subjectSlug: 'different-sheet' }],
    ],
  }
  const str = JSON.stringify({ sheet_syllabus: sheet })
  return [str.slice(0, 50), str.slice(50)]
    .map((c) => '<script>self.__next_f.push(' + JSON.stringify([1, c]) + ')</script>')
    .join('')
}

test('TUF sync imports only identified checks and keeps historical solves out of today', () => {
  const data = starter()
  const p = data.problems.find((x) => x.title === 'Pattern 1')
  p.confidence = 4
  p.notes = 'Keep my notes'
  p.due = '2027-02-01'
  data.settings.prior = 1
  const input = readSheet(fixture())
  assert.equal(input.solved.length, 2)
  const result = matchSheet(data.problems, input.solved)
  assert.equal(result.items.length, 2)
  const next = workspace.parse(
    mergeSheet(
      data,
      result.items.map((x) => x.id),
      1,
    ),
  )
  assert.deepEqual(
    next.problems.find((x) => x.id === p.id),
    { ...p, done: 'undated' },
  )
  assert.equal(next.settings.prior, 0)
  assert.equal(data.settings.prior, 1)
  const stats = overview(next, START)
  assert.equal(stats.solved, 2)
  assert.equal(stats.dayStats(START).actual, 0)
  assert.equal(stats.streak, 0)
  assert.equal(stats.events.length, 0)
  assert.equal(stats.projection, null)
  assert.equal(matchSheet(next.problems, input.solved).already, 2)
  assert.equal(matchSheet(next.problems, input.solved).items.length, 0)
  assert.deepEqual(mergeCSV(csv(next), next.problems).list, next.problems)
})
test('Reject missing evidence, ambiguous titles and invalid overlap', () => {
  const { problems } = starter()
  assert.ok(readSheet('<title>Profile</title>74 solved').error)
  assert.ok(
    readSheet(fixture().replaceAll('solved', 'unknown').replaceAll('completed', 'unknown')).error,
  )
  assert.equal(matchSheet(problems, [{ title: 'Basic Hashing' }]).skipped, 1)
  assert.equal(matchSheet(problems, [{ title: 'Pattern 1', key: 'unknown' }]).skipped, 1)
  assert.throws(() => mergeSheet(starter(), [problems[0].id], 1))
})
test('Visible checked rows supplement saved sheet status and respect unchecked rows', () => {
  const row = (title, checked) =>
    '<tr><td><button role="checkbox" aria-checked="' +
    checked +
    '"></button></td><td><span class="test__problemLabel">' +
    title +
    '</span></td></tr>'
  const result = readSheet(fixture() + row('Pattern 1', false) + row('Pattern 2', true))
  assert.deepEqual(
    result.solved.map((x) => x.title),
    ['Breaking The Myth', 'Pattern 2'],
  )
})
