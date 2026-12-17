import Papa from 'papaparse'
import { problem, sameProblem, platforms, levels } from '../shared/data.js'
import { today } from '../shared/planner.js'
export function download(name, text) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([text], { type: name.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'application/json' }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function csv(data) {
  return Papa.unparse(
    data.problems.map(({ reviews, ...item }) => ({ ...item, reviews: reviews.join('|') })),
    { escapeFormulae: true },
  )
}
export function mergeCSV(text, problems) {
  const result = Papa.parse(text, {
    delimiter: ',',
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
  })
  if (result.errors.length || !result.data.length || !result.meta.fields.includes('title'))
    throw Error('Expected valid CSV with a title column.')
  if (result.data.length > 3000) throw Error('Import up to 3,000 rows at a time.')
  const list = [...problems],
    seen = new Set()
  for (const [index, row] of result.data.entries()) {
    const error = (message) => {
      throw Error('Row ' + (index + 2) + ' — ' + message)
    }
    const title = row.title?.trim()
    if (!title) error('Title is required.')
    let match = list.find((x) => row.id === x.id)
    if (!match) {
      const matches = list.filter((p) => sameProblem(p, { ...row, title }))
      match = matches.find((p) => p.title.toLowerCase() === title.toLowerCase()) || matches[0]
      if (
        matches.length > 1 &&
        matches.filter((p) => p.title.toLowerCase() === title.toLowerCase()).length !== 1
      )
        error('Ambiguous match. Include the ID from a CSV export.')
    }
    const item = { ...(match || problem()), title: match?.title || title }
    if (seen.has(item.id)) error('Duplicate entry in import.')
    seen.add(item.id)
    for (const key of [
      'notes',
      'due',
      'alternate',
      'topic',
      'url',
      'difficulty',
      'platform',
      'confidence',
      'reviews',
      'done',
    ]) {
      let value = row[key]?.trim()
      if (value == null) continue
      if (
        match &&
        row.id !== item.id &&
        ['platform', 'alternate', 'url', 'topic', 'difficulty'].includes(key)
      )
        continue
      if (key === 'confidence') value = Number(value)
      if (key === 'reviews') value = value ? value.split('|') : []
      if (key === 'difficulty')
        value = levels.find((v) => v.toLowerCase() === value.toLowerCase()) || value
      if (key === 'platform')
        value = platforms.find((v) => v.toLowerCase() === value.toLowerCase()) || value
      if (key === 'done' && /^(true|yes|1|solved)$/i.test(value)) value = item.done || today()
      if (key === 'done' && /^(false|no|0|unsolved)$/i.test(value)) value = ''
      item[key] = value
    }
    if (match) list[list.indexOf(match)] = item
    else list.push(item)
  }
  return { list, count: seen.size, added: list.length - problems.length }
}
