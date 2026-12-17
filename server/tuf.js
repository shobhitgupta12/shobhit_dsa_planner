import { PROFILE } from '../shared/data.js'
let cached, pending
const ttl = 15 * 60 * 1000

// Read only the public profile's numeric summary. Never accept an arbitrary URL.
export function parseProfile(html) {
  const text = html.replaceAll('\\"', '"')
  const stats = {}
  for (const match of text.matchAll(/"platform":"([^"]{1,30})","solved":(\d+),"total":(\d+)/g)) {
    const key = match[1].toLowerCase()
    if (key === 'tuf' || key === 'leetcode')
      stats[key] = { solved: Number(match[2]), total: Number(match[3]) }
  }
  if (!stats.tuf || !stats.tuf.total || stats.tuf.solved > stats.tuf.total)
    throw Error('Missing public summary')
  return { ...stats, updated: Date.now() }
}
export async function publicProfile() {
  if (cached && Date.now() - cached.updated < ttl) return cached
  if (!pending)
    pending = fetch(PROFILE, { signal: AbortSignal.timeout(8500), redirect: 'error' })
      .then(async (res) => {
        if (!res.ok) throw Error('TUF unavailable')
        cached = parseProfile(await res.text())
        return cached
      })
      .finally(() => {
        pending = null
      })
  return pending
}
export async function profileRoute(req, res) {
  try {
    const profile = await publicProfile()
    res.set('Cache-Control', 'public, max-age=60, s-maxage=300')
    res.json(profile)
  } catch {
    if (cached) return res.json({ ...cached, stale: true })
    res.status(502).json({ error: 'Public profile unavailable. Try again later.' })
  }
}
