import { test } from 'node:test'
import assert from 'node:assert/strict'
import { connectionString, configure } from '../scripts/connect-atlas.mjs'

test('Atlas setup rejects placeholders and sends encoded credentials only on stdin', () => {
  const host = 'cluster0.example.mongodb.net'
  assert.throws(() => connectionString('alice', 'fake', 'bad.host'))
  assert.throws(() => connectionString('<db_username>', '<db_password>', host))
  assert.throws(() => connectionString('alice', '', host))
  const uri = connectionString('ali@ce', 'fake:/#?[]$%*', host)
  assert.ok(
    uri.startsWith(
      'mongodb+srv://ali%40ce:fake%3A%2F%23%3F%5B%5D%24%25%2a@cluster0.example.mongodb.net/',
    ),
  )
  const calls = []
  configure(uri, false, (cmd, options) => {
    calls.push([cmd, options])
    return { status: 0 }
  })
  assert.equal(calls[0][1].input, uri)
  assert.ok(!calls[0][0].includes('fake'))
  assert.ok(!calls[0][0].includes('--force'))
  assert.match(calls[0][0], /--sensitive/)
  assert.match(calls[1][0], /deploy --prod/)
  assert.equal(calls[1][1].input, undefined)
  let count = 0
  assert.throws(() =>
    configure(uri, false, () => {
      count++
      return { status: 1 }
    }),
  )
  assert.equal(count, 1)
})
