import { test } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { createApp, Workspace } from '../server/app.js'
import { problem } from '../shared/data.js'
import { once } from 'node:events'

test('API handles disconnection, real writes, conflicts, validation and backup restore', async (t) => {
  const server = createApp().listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    server.close()
    if (mongoose.connection.readyState === 1) {
      await Workspace.deleteOne({ _id: 'shobhit' })
      await mongoose.disconnect()
    }
  })
  const api = (route, method = 'GET', body, revision = 0) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/' + route, {
      method,
      headers: { 'Content-Type': 'application/json', 'If-Match': String(revision), 'X-PrepOS': '1' },
      body: JSON.stringify(body),
    })
  assert.equal((await api('workspace')).status, 503)
  await mongoose.connect(
    'mongodb://127.0.0.1:27017/prepos_test_' + crypto.randomUUID().replaceAll('-', ''),
    { serverSelectionTimeoutMS: 3000 },
  )
  const { data } = await (await api('workspace')).json()
  assert.equal(data.problems.length, 495)
  const item = { ...problem(), title: 'A unique test problem' }
  assert.equal((await api('problems', 'POST', item)).status, 200)
  const path = 'problems/' + item.id
  assert.equal((await api(path, 'PUT', item)).status, 409)
  assert.equal((await api(path, 'PUT', { ...item, confidence: 8 }, 1)).status, 400)
  assert.equal((await api(path, 'PUT', { ...item, confidence: 5 }, 1)).status, 200)
  assert.equal((await (await api(path)).json()).confidence, 5)
  assert.equal((await api(path, 'DELETE', undefined, 2)).status, 200)
  assert.equal((await api(path)).status, 404)
  assert.equal((await api('workspace', 'PUT', {}, 3)).status, 400)
  assert.equal((await api('workspace', 'PUT', data, 3)).status, 200)
  assert.deepEqual((await (await api('workspace')).json()).data, data)
  // Simulate a workspace saved before the learning tab existed.
  await Workspace.updateOne({ _id: 'shobhit' }, { $unset: { 'data.learning': 1 } })
  const list = await (await api('learning')).json()
  assert.equal(list.length, 60)
  const topic = { ...list[0], notes: 'Test note', confidence: 4, done: '2026-12-17', due: '2026-12-18' }
  const topicPath = 'learning/' + topic.id
  assert.equal((await api(topicPath, 'PUT', topic, 4)).status, 200)
  assert.deepEqual(await (await api(topicPath)).json(), topic)
  assert.equal(
    (await api('learning', 'POST', { ...topic, id: 'new', subject: 'Invalid' }, 5)).status,
    400,
  )
  assert.equal((await api('learning', 'POST', { ...topic, id: 'new' }, 5)).status, 200)
  assert.equal((await api('learning/new', 'DELETE', undefined, 6)).status, 200)
  assert.equal((await api(topicPath, 'DELETE', undefined, 7)).status, 200)
  assert.equal((await (await api('learning')).json()).length, 59)
})
