import mongoose from 'mongoose'
import { timingSafeEqual } from 'node:crypto'
import { createApp } from '../server/app.js'
import {
  sessionToken,
  startSession,
  endSession,
  resumeSession,
  clearCookie,
} from '../server/sessions.js'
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
  const sessionRoute = path === '/api/session'
  const workspace = req.method === 'GET' && path === '/api/workspace'
  const owner = authorized(req)
  const token = sessionToken(req)
  const configured = !!uri && process.env.PREPOS_OWNER_KEY?.length >= 32
  function deny() {
    if (!req.headers.authorization && workspace) {
      return res
        .status(200)
        .json({ preview: true, configured: !!configured, data: preview, revision: 0 })
    }
    return res.status(401).json({ error: 'Sign in with your private workspace key to continue.' })
  }
  if (sessionRoute) {
    if (!['POST', 'DELETE'].includes(req.method))
      return res.status(405).json({ error: 'Unsupported method.' })
    if (
      req.headers['x-prepos'] !== '1' ||
      (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
    )
      return res.status(403).json({ error: 'Use the PrepOS sign-in form.' })
    if (req.method === 'DELETE' && (!token || !configured)) {
      clearCookie(res)
      return res.status(200).json({ signedIn: false })
    }
    if (req.method === 'POST' && !owner) return deny()
  } else if (!owner && (req.headers.authorization || !configured || !token)) {
    return deny()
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
    if (sessionRoute) {
      if (req.method === 'DELETE') {
        await endSession(token)
        clearCookie(res)
        return res.status(200).json({ signedIn: false })
      }
      await startSession(res, token)
      return res.status(200).json({ signedIn: true })
    }
    if (!owner && !(await resumeSession(res, token, workspace))) return deny()
  } catch {
    return res
      .status(503)
      .json({ error: 'Atlas connection failed. Check the database credentials and network access.' })
  }
  return app(req, res)
}
