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

  const auth = { ...headers, 'X-PrepOS': '1' }
  const login = async (h = auth) => fetch(url + 'session', { method: 'POST', headers: h })
  assert.equal((await login(headers)).status, 403)
  assert.equal((await login({ ...auth, Authorization: 'Bearer wrong' })).status, 401)
  const created = await login()
  assert.equal(created.status, 200)
  const setCookie = created.headers.get('set-cookie')
  for (const attr of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=7776000'])
    assert.ok(setCookie.includes(attr))
  assert.ok(!setCookie.includes(key))
  const cookie = setCookie.split(';')[0]
  const read = async () => (await fetch(url + 'workspace', { headers: { cookie } })).json()
  const session = mongoose.model('OwnerSession')
  const stored = await session.findOne().lean()
  assert.ok(!cookie.includes(stored._id))
  assert.equal((await read()).data.projects[0].notes, p.notes)
  assert.equal((await fetch(url + 'workspace', { method: 'PUT', headers: { cookie } })).status, 403)
  await session.updateOne({ _id: stored._id }, { expiresAt: new Date(Date.now() + 86400000) })
  const renewed = await fetch(url + 'workspace', { headers: { cookie } })
  assert.ok(renewed.headers.get('set-cookie')?.includes('Max-Age=7776000'))
  process.env.PREPOS_OWNER_KEY = crypto.randomUUID()
  assert.equal((await read()).preview, true)
  process.env.PREPOS_OWNER_KEY = key
  const logout = await fetch(url + 'session', { method: 'DELETE', headers: { cookie, 'X-PrepOS': '1' } })
  assert.equal(logout.status, 200)
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/)
  assert.equal((await read()).preview, true)
  const fresh = (await login()).headers.get('set-cookie').split(';')[0]
  await session.updateOne({}, { expiresAt: new Date(0) })
  assert.equal(
    (await (await fetch(url + 'workspace', { headers: { cookie: fresh } })).json()).preview,
    true,
  )
  await session.deleteMany({})
})
