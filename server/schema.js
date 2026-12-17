import { z } from 'zod'
import { starterLearning } from './learning.js'
import {
  learningSubjects,
  levels,
  platforms,
  stages,
  types,
  subjects,
  tracks,
  sameProblem,
} from '../shared/data.js'
const id = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/)
const date = z.iso.date().or(z.literal(''))
const title = z.string().trim().min(1).max(200)
const notes = z.string().max(10000)
const url = z
  .url({ protocol: /^https?$/ })
  .or(z.literal(''))
  .refine((v) => v.length <= 1500)
const count = z.int().min(0).max(100000)
const hours = z.number().min(0).max(24)
const unique = (list) => new Set(list.map((x) => x.id)).size === list.length
const study = {
  id,
  title,
  notes,
  confidence: z.int().min(0).max(5),
  done: date,
  due: date,
  reviews: z.array(z.iso.date()),
}
const problem = z.strictObject({
  ...study,
  done: date.or(z.literal('undated')),
  topic: title,
  platform: z.enum(platforms),
  difficulty: z.enum(levels),
  url,
  alternate: url,
})
const topic = z.strictObject({ ...study, subject: z.enum(subjects) })
const task = z
  .strictObject({ id, title, type: z.enum(types), stage: z.enum(stages), deadline: date, done: date })
  .refine((t) => (t.stage === 'Done') === !!t.done, 'Task status and completion date disagree')
const project = z.strictObject({
  id,
  title,
  tech: z.string().max(500),
  github: url,
  demo: url,
  notes,
  deadline: date,
  tasks: z.array(task).refine(unique, 'Repeated task ID'),
})
const goal = z.strictObject({
  id,
  title,
  track: z.enum(tracks),
  minutes: z.int().min(1).max(1440),
  done: z.boolean(),
})
const plan = z.strictObject({
  id: z.iso.date(),
  hours,
  rest: z.boolean(),
  commitment: z.string().max(500),
  target: count,
  goals: z.array(goal).refine(unique, 'Repeated goal ID'),
})
const dailyTarget = z.int().min(0).max(495)
const settings = z.strictObject({
  rotateCourses: z.boolean().optional(),
  pace: z
    .strictObject({
      vacation: dailyTarget,
      weekend: dailyTarget,
      college: dailyTarget,
    })
    .optional(),
  prior: count.max(495),
  tuf: count,
  leet: count,
  sprintHours: hours,
  weekdayHours: hours,
  weekendHours: hours,
  sprintGoal: count.max(495),
})
export const workspace = z
  .strictObject({
    version: z.literal(1),
    settings,
    problems: z.array(problem),
    topics: z.array(topic),
    learning: z
      .array(z.strictObject({ ...study, subject: z.enum(learningSubjects), project: z.boolean() }))
      .default(starterLearning),
    projects: z.array(project),
    plans: z.array(plan),
  })
  .superRefine((data, ctx) => {
    const fail = (message) => ctx.addIssue({ code: 'custom', message })
    for (const k of ['problems', 'topics', 'projects', 'plans', 'learning'])
      if (!unique(data[k])) fail('Duplicate ID in ' + k)
    const sheet = data.problems.filter((p) => p.platform === platforms[0])
    if (sheet.length > 495 || sheet.filter((p) => p.done).length + data.settings.prior > 495)
      fail('A2Z has 495 entries. Edit an existing entry or reduce the earlier count.')
    // Distinct official entries may share a practice link. Custom records may not duplicate them.
    const known = data.problems.filter((p) => /^sheet-\d+$/.test(p.id))
    for (const p of data.problems) {
      if (/^sheet-\d+$/.test(p.id)) continue
      const twin = known.find((q) => sameProblem(q, p))
      if (twin) {
        fail('Already tracked as “' + twin.title + '”. Update that entry instead.')
        break
      }
      known.push(p)
    }
  })
