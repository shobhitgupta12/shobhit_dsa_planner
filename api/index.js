import mongoose from 'mongoose'
import { timingSafeEqual } from 'node:crypto'
import { createApp } from '../server/app.js'
import { starter } from '../server/seed.js'
import { publicProfile } from '../server/tuf.js'

const app = createApp(false, true)
let connecting
const preview = starter()
function authorized(req) {
  const key = process.env.PREPOS_OWNER_KEY
  if (!key || key.length < 32) return false
  const expected = Buffer.from('Bearer ' + key)
  const received = Buffer.from(req.headers.authorization || '')
  return received.length === expected.length && timingSafeEqual(received, expected)
}

export default async function handler(req, res) {
  const path = new URL(req.url, 'http://localhost').pathname
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (req.method === 'GET' && path === '/api/profile') {
    try {
      const profile = await publicProfile()
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300')
      return res.status(200).json(profile)
    } catch {
      return res.status(502).json({ error: 'Cannot refresh TUF right now.' })
    }
  }
  const uri = process.env.MONGODB_URI
  if (!authorized(req)) {
    if (!req.headers.authorization && req.method === 'GET' && path === '/api/workspace') {
      return res
        .status(200)
        .json({
          preview: true,
          configured: !!uri && !!process.env.PREPOS_OWNER_KEY,
          data: preview,
          revision: 0,
        })
    }
    return res.status(401).json({ error: 'Sign in with your private workspace key to continue.' })
  }
  if (!uri)
    return res
      .status(503)
      .json({ error: 'MongoDB Atlas is not configured. Set MONGODB_URI in Vercel and redeploy.' })
  try {
    if (mongoose.connection.readyState !== 1) {
      connecting ??= mongoose
        .connect(uri, { dbName: 'shobhit_prep_os', maxPoolSize: 4, serverSelectionTimeoutMS: 5000 })
        .finally(() => {
          connecting = null
        })
      await connecting
    }
  } catch {
    return res
      .status(503)
      .json({ error: 'Atlas connection failed. Check the database credentials and network access.' })
  }
  return app(req, res)
}
