import { platforms, SHEET } from '../shared/data.js'
const normalize = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase()
function identify(item) {
  if (item.platform !== platforms[0] || !item.url) return null
  const url = new URL(item.url)
  if (url.origin !== 'https://takeuforward.org') return null
  if (url.pathname === new URL(SHEET).pathname)
    return { key: url.searchParams.get('open'), category: '' }
  const m = url.pathname.match(/^\/practice\/dsa\/([^/]+)\/?$/)
  return m ? { key: m[1], category: url.searchParams.get('category') } : null
}
export function matchSheet(problems, rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 1500) throw Error('No usable sheet records.')
  const candidates = problems.map((item) => ({ item, link: identify(item) })).filter((x) => x.link)
  const matches = new Map()
  let skipped = 0
  for (const row of rows) {
    if (typeof row?.title !== 'string') throw Error('Invalid TUF row.')
    let results = candidates.filter(({ item, link }) =>
      row.key
        ? link.key === row.key && (!link.category || !row.category || link.category === row.category)
        : normalize(item.title) === normalize(row.title),
    )
    if (results.length > 1 && row.topic)
      results = results.filter(({ item }) => normalize(item.topic) === normalize(row.topic))
    if (results.length !== 1) {
      skipped++
      continue
    }
    const item = results[0].item
    matches.set(item.id, item)
  }
  const items = [...matches.values()]
  return { items: items.filter((p) => !p.done), already: items.filter((p) => p.done).length, skipped }
}

export function mergeSheet(data, ids, overlap) {
  const selected = new Set(ids)
  const problems = data.problems.map((p) =>
    selected.has(p.id) && p.platform === platforms[0] && !p.done ? { ...p, done: 'undated' } : p,
  )
  const changed = problems.filter((p, i) => p !== data.problems[i]).length
  if (
    !changed ||
    !Number.isInteger(overlap) ||
    overlap < 0 ||
    overlap > Math.min(changed, data.settings.prior)
  )
    throw Error('Check your selection and earlier credit.')
  return { ...data, problems, settings: { ...data.settings, prior: data.settings.prior - overlap } }
}
