import express from 'express'
import mongoose from 'mongoose'
import helmet from 'helmet'
import { ZodError } from 'zod'
import { workspace } from './schema.js'
import { starter } from './seed.js'
import { profileRoute } from './tuf.js'
import { resolve } from 'node:path'

// One atomic aggregate for a personal workspace. Its nested data is validated on every write.
const schema = new mongoose.Schema(
  {
    _id: String,
    revision: { type: Number, required: true, min: 0 },
    data: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      validate: (v) => workspace.safeParse(v).success,
    },
  },
  { versionKey: false, timestamps: true, bufferCommands: false },
)
export const Workspace = mongoose.model('Workspace', schema)
const key = 'shobhit'
const collections = ['problems', 'topics', 'projects', 'plans', 'learning']
const unavailable =
  'MongoDB is unavailable. Start the MongoDB service or check MONGODB_URI in .env and restart the server. Changes have not been confirmed.'
export function createApp(production = false, cloud = false) {
  const app = express()
  app.use(helmet({ contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': null } } }))
  app.get('/api/profile', profileRoute)
  app.use(
    '/api',
    (req, res, next) => {
      res.set('Cache-Control', 'no-store')
      if (!cloud && !['localhost', '127.0.0.1'].includes(req.hostname))
        return res.status(403).json({ error: 'Local connections only' })
      if (
        req.method !== 'GET' &&
        (req.headers['x-prepos'] !== '1' || req.headers['sec-fetch-site'] === 'cross-site')
      )
        return res.status(403).json({ error: 'Use the local PrepOS client.' })
      if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: unavailable })
      next()
    },
    express.json({ limit: '8mb' }),
  )
  app.get('/api/health', async (req, res) => {
    await mongoose.connection.db.admin().ping()
    res.json({ connected: true })
  })
  app.use('/api', async (req, res, next) => {
    let doc = await Workspace.findById(key).lean()
    if (!doc)
      doc = await Workspace.findOneAndUpdate(
        { _id: key },
        { $setOnInsert: { data: workspace.parse(starter()), revision: 0 } },
        { upsert: true, returnDocument: 'after' },
      ).lean()
    // Supply the new checklist to earlier workspaces without rewriting any saved history.
    if (doc.data.learning === undefined) doc.data = workspace.parse(doc.data)
    req.state = doc
    next()
  })
  const send = (res, doc) =>
    res.json({ data: doc.data, revision: doc.revision, ...(cloud && { signedIn: true }) })
  async function save(req, res, payload) {
    const data = workspace.parse(payload)
    if (Buffer.byteLength(JSON.stringify(data)) > 7900000)
      return res.status(413).json({ error: 'Workspace exceeds the 7.9 MB backup limit.' })
    if (req.get('If-Match') === String(req.state.revision)) {
      const doc = await Workspace.findOneAndUpdate(
        { _id: key, revision: req.state.revision },
        { $set: { data }, $inc: { revision: 1 } },
        { returnDocument: 'after', runValidators: true },
      ).lean()
      if (doc) return send(res, doc)
    }
    res.status(409).json({ error: 'Another tab changed this workspace. Reload before editing again.' })
  }
  app.get('/api/workspace', (req, res) => send(res, req.state))
  app.put('/api/workspace', (req, res) => save(req, res, req.body))
  app.put('/api/settings', (req, res) => save(req, res, { ...req.state.data, settings: req.body }))
  for (const field of collections) {
    const path = '/api/' + field
    app.get(path, (req, res) => res.json(req.state.data[field]))
    app.post(path, (req, res) =>
      save(req, res, { ...req.state.data, [field]: [...req.state.data[field], req.body] }),
    )
    app.all(path + '/:id', (req, res) => {
      const data = req.state.data,
        list = data[field],
        index = list.findIndex((row) => row.id === req.params.id)
      if (index < 0) return res.status(404).json({ error: 'Entry missing. Reload this page.' })
      if (req.method === 'GET') return res.json(list[index])
      if (req.method === 'DELETE') list.splice(index, 1)
      else if (req.method === 'PUT') list[index] = { ...req.body, id: req.params.id }
      else return res.sendStatus(405)
      return save(req, res, data)
    })
  }
  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API route' }))
  if (production) {
    app.use(express.static(resolve('dist')))
    app.get('/{*path}', (req, res) => res.sendFile(resolve('dist/index.html')))
  }
  app.use((err, req, res, next) => {
    if (err instanceof ZodError) {
      const issue = err.issues[0]
      return res
        .status(400)
        .json({ error: [issue.path.join('.'), issue.message].filter(Boolean).join(' — ') })
    }
    if (err.status === 413 || err.status === 400)
      return res.status(err.status).json({ error: 'Invalid JSON or file over 8 MB.' })
    console.error(err.name)
    res.status(503).json({ error: unavailable })
  })
  return app
}
