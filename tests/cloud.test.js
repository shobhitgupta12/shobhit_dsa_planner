import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import mongoose from 'mongoose'
import express from 'express'
import handler from '../api/index.js'
import { Workspace } from '../server/app.js'
import { parseProfile } from '../server/tuf.js'

test('TUF parser reads both platform counts and fails closed on unknown markup', () => {
  const info = parseProfile(
    JSON.stringify(
      JSON.stringify({
        TUF: { platform: 'TUF', solved: 74, total: 1480 },
        LeetCode: { platform: 'LeetCode', solved: 36, total: 4143 },
      }),
    ),
  )
  assert.equal(info.tuf.solved, 74)
  assert.equal(info.leetcode.solved, 36)
  assert.throws(() => parseProfile('<title>Unavailable</title>'))
})
test('cloud preview cannot read personal notes or write, owner can save', async (t) => {
  const key = crypto.randomUUID()
  process.env.PREPOS_OWNER_KEY = key
  delete process.env.MONGODB_URI
  const server = express().use(handler).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    server.close()
    if (mongoose.connection.readyState === 1) {
      await Workspace.deleteOne({ _id: 'shobhit' })
      await mongoose.disconnect()
    }
  })
  const url = 'http://127.0.0.1:' + server.address().port + '/api/'
  const headers = { Authorization: 'Bearer ' + key }
  assert.equal((await fetch(url + 'workspace', { headers })).status, 503)
  assert.equal((await fetch(url + 'projects')).status, 401)
  assert.equal((await fetch(url + 'workspace', { method: 'PUT' })).status, 401)
  process.env.MONGODB_URI =
    'mongodb://127.0.0.1:27017/prepos_test_' + crypto.randomUUID().replaceAll('-', '')
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 })
  const { data, revision } = await (await fetch(url + 'workspace', { headers })).json()
  const p = data.projects[0]
  p.notes = 'Private test note'
  const saved = await fetch(url + 'projects/' + p.id, {
    method: 'PUT',
    headers: {
      ...headers,
      'If-Match': String(revision),
      'X-PrepOS': '1',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(p),
  })
  assert.equal(saved.status, 200)
  const published = await (await fetch(url + 'workspace')).json()
  assert.equal(published.preview, true)
  assert.notEqual(published.data.projects[0].notes, p.notes)
  assert.equal(
    (await (await fetch(url + 'workspace', { headers })).json()).data.projects[0].notes,
    p.notes,
  )
})
