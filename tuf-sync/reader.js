// Only parse JSON and inert strings. Never run scripts or insert the saved HTML into the page.
const slug = 'strivers-a2z-dsa-sheet'
function syllabus(text) {
  const offset = text.indexOf('"sheet_syllabus":')
  if (offset < 0) return null
  const start = text.indexOf('{', offset)
  let depth = 0,
    quoted = false
  for (let i = start; i >= 0 && i < text.length; i++) {
    if (quoted && text[i] === '\\') {
      i++
      continue
    }
    if (text[i] === '"') quoted = !quoted
    if (!quoted && text[i] === '{') depth++
    if (!quoted && text[i] === '}' && --depth === 0) return JSON.parse(text.slice(start, i + 1))
  }
  return null
}
function decode(label) {
  return label
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(?:39|x27);/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .trim()
}
export function readSheet(html) {
  if (typeof html !== 'string' || html.length > 18000000) throw Error('Choose a smaller TUF sheet.')
  const chunks = []
  for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    const i = m[1].indexOf('self.__next_f.push(')
    if (i < 0) continue
    const args = m[1].slice(i + 'self.__next_f.push('.length, m[1].lastIndexOf(')'))
    try {
      const [k, value] = JSON.parse(args)
      if (k === 1 && typeof value === 'string') chunks.push(value)
    } catch {
      /* Ignore unrelated scripts. */
    }
  }
  const text = chunks.join('')
  const sheet = syllabus(text)
  const solved = []
  const visible = new Map()
  for (const row of html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || []) {
    const check = row.match(/<button\b[^>]*role="checkbox"[^>]*>/i)?.[0]
    const label = row.match(/<span[^>]*class="[^"]*problemLabel[^"]*"[^>]*>([^<]+)<\/span>/i)?.[1]
    if (check && label && /aria-checked="(?:true|false)"/.test(check))
      visible.set(decode(label), check.includes('aria-checked="true"'))
  }
  if (sheet && Array.isArray(sheet.rows) && Array.isArray(sheet.fields)) {
    const roots = new Set(sheet.roots || [])
    let topic = ''
    for (const [index, [k, ...values]] of sheet.rows.entries()) {
      const row = Object.fromEntries(sheet.fields[k].map((name, i) => [name, values[i]]))
      if (roots.has(index) && typeof row.label === 'string') topic = row.label.trim()
      if (row.type !== 'item' || row.redirectTo?.subjectSlug !== slug || typeof row.label !== 'string')
        continue
      const title = row.label.trim()
      if (
        !['solved', 'completed', 'done'].includes(String(row.status).toLowerCase()) ||
        visible.get(title) === false
      )
        continue
      const link = row.redirectTo
      const key = link.layoutType === 'practice' ? link.itemSlug : String(row.id)
      if (typeof key === 'string' && /^[a-z0-9_',()-]{1,180}$/i.test(key))
        solved.push({
          title,
          key,
          topic,
          category: typeof link.category === 'string' ? link.category : '',
        })
    }
  }
  if (html.includes(slug) || /Striver.{0,10}A2Z/i.test(html)) {
    for (const [title, checked] of visible)
      if (checked && !solved.some((r) => r.title === title)) solved.push({ title })
  }
  if (!solved.length)
    return {
      error:
        'No checked A2Z rows found. Sign in to Take U Forward, confirm the sheet shows your solves and retry.',
    }
  return { solved }
}
