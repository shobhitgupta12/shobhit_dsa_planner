import { writeFile } from 'node:fs/promises'
const base = 'https://takeuforward.org'
const response = await fetch(base + '/prep-hub/strivers-a2z-dsa-sheet')
if (!response.ok) throw Error('Sheet unavailable')
const html = await response.text()
const text = [...html.matchAll(/self\.__next_f\.push\((\[1,.*?\])\)<\/script>/gs)]
  .map((m) => JSON.parse(m[1])[1])
  .join('')
const offset = text.indexOf('"sheet_syllabus":')
if (offset < 0) throw Error('Public syllabus format changed')
const start = text.indexOf('{', offset)
let depth = 0,
  quoted = false,
  i = start
for (; i < text.length; i++) {
  if (quoted && text[i] === '\\') {
    i++
    continue
  }
  if (text[i] === '"') quoted = !quoted
  if (!quoted && text[i] === '{') depth++
  if (!quoted && text[i] === '}' && !--depth) break
}
const { fields, rows, ...meta } = JSON.parse(text.slice(start, i + 1))
const items = rows.map(([k, ...values]) =>
  Object.fromEntries(fields[k].map((field, i) => [field, values[i]])),
)

const list = []
let topic
for (const item of items) {
  if (meta.roots.includes(items.indexOf(item))) topic = item.label.trim()

  if (item.type !== 'item') continue

  item.difficulty ||= 'unspecified'
  const link = item.redirectTo
  list.push([
    item.label,
    topic,
    item.difficulty,
    link?.itemSlug && link.layoutType === 'practice'
      ? base +
        '/practice/dsa/' +
        link.itemSlug +
        '?category=' +
        link.category +
        '&source=strivers-a2z-dsa-sheet'
      : base + '/prep-hub/strivers-a2z-dsa-sheet?open=' + item.id,
    item.leetcode_link?.startsWith('https://leetcode.com/') ? item.leetcode_link : '',
  ])
}
console.log(list.length, 'entries')
if (list.length !== 495 || list.some((r) => !r[1])) throw Error('Review catalog before updating')
await writeFile('server/catalog.json', '[\n' + list.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n')
