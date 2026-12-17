import { createHmac, randomBytes } from 'node:crypto'
import mongoose from 'mongoose'

const name = '__Host-prepos'
const lifetime = 90 * 86400
const sessions = mongoose.model(
  'OwnerSession',
  new mongoose.Schema(
    {
      _id: String,
      expiresAt: { type: Date, required: true, expires: 0 },
    },
    { versionKey: false, bufferCommands: false },
  ),
)

// Only a keyed digest is stored. Changing the owner key invalidates older sessions.
function digest(token) {
  return createHmac('sha256', process.env.PREPOS_OWNER_KEY).update(token).digest('hex')
}

export function sessionToken(req) {
  return req.headers.cookie?.match(/(?:^|;\s*)__Host-prepos=([a-f0-9]{64})(?:;|$)/)?.[1]
}

function setCookie(res, token, seconds = lifetime) {
  res.setHeader(
    'Set-Cookie',
    name + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + seconds,
  )
}

export function clearCookie(res) {
  setCookie(res, '', 0)
}

export async function startSession(res, previous) {
  const token = randomBytes(32).toString('hex')
  if (previous) await endSession(previous)
  await sessions.create({ _id: digest(token), expiresAt: new Date(Date.now() + lifetime * 1000) })
  setCookie(res, token)
}

export async function endSession(token) {
  await sessions.deleteOne({ _id: digest(token) })
}

export async function resumeSession(res, token, renew) {
  const now = Date.now()
  const filter = { _id: digest(token), expiresAt: { $gt: new Date(now) } }
  const session = await sessions.findOne(filter).lean()
  if (!session) {
    clearCookie(res)
    return false
  }
  // Renew at most once a day. MongoDB's TTL cleanup can run after the actual expiry.
  if (renew && session.expiresAt.getTime() <= now + (lifetime - 86400) * 1000) {
    const result = await sessions.updateOne(filter, {
      $max: { expiresAt: new Date(now + lifetime * 1000) },
    })
    if (!result.matchedCount) return false
    setCookie(res, token)
  }
  return true
}
