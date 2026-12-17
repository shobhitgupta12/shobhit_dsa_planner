import express from 'express'
import { starter } from '../server/seed.js'
import { resolve } from 'node:path'
const app = express()
const data = starter()
app.get('/api/profile', (req, res) =>
  res.json({ tuf: { solved: 74, total: 1480 }, leetcode: { solved: 36, total: 4143 } }),
)
app.get('/api/workspace', (req, res) => res.json({ data, revision: 0 }))
app.use(express.static('dist'))
app.get('/{*path}', (req, res) => res.sendFile(resolve('dist/index.html')))
export default app
