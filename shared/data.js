export const START = '2026-12-17',
  SPRINT = '2027-01-11',
  END = '2027-06-17'
export const SHEET = 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet'
export const PROFILE = 'https://takeuforward.org/profile/shobhitguptaaa'
export const subjects = ['DBMS', 'Operating Systems', 'Computer Networks', 'OOP']
export const platforms = ['Striver A2Z', 'Take U Forward', 'LeetCode', 'Custom']
export const levels = ['Basic', 'Core', 'Pro', 'Easy', 'Medium', 'Hard', 'Unspecified']
export const stages = ['To do', 'In progress', 'Done']
export const types = ['Task', 'Feature', 'Milestone']
export const learningSubjects = [
  'SQL',
  'Data science',
  'Machine learning',
  'Deep learning',
  'AI engineering',
]
export const courses = [
  {
    code: 'CEE107',
    name: 'Construction Project Management and Economics',
    credits: 4,
    type: 'Elective Course',
  },
  { code: 'CEE115', name: 'Disaster Management', credits: 4, type: 'Elective Course' },
  { code: 'MHN404', name: 'Financial Markets', credits: 3, type: 'HCM Elective Course' },
  {
    code: 'CH6004',
    name: 'Green Chemical Processing and Technologies for Circular Economy',
    credits: 4,
    type: 'Open Elective Course',
  },
]
export const courseByCode = new Map(courses.map((c) => [c.code, c]))
export const tracks = [
  'DSA',
  'MERN',
  'Core CS',
  'Revision',
  'Other',
  ...learningSubjects,
  ...courseByCode.keys(),
]
export const studyField = (item) =>
  learningSubjects.includes(item.subject) ? 'learning' : item.subject ? 'topics' : 'problems'
export const studyTrack = (item) =>
  learningSubjects.includes(item.subject) ? item.subject : item.subject ? 'Core CS' : 'DSA'
export const id = () => crypto.randomUUID()
export const studyItem = () => ({
  id: id(),
  title: '',
  notes: '',
  confidence: 0,
  done: '',
  due: '',
  reviews: [],
})
export const problem = () => ({
  ...studyItem(),
  topic: 'Arrays',
  platform: platforms[3],
  difficulty: 'Easy',
  url: '',
  alternate: '',
})
export const task = () => ({
  id: id(),
  title: '',
  type: types[0],
  stage: stages[0],
  deadline: '',
  done: '',
})
export const project = () => ({
  id: id(),
  title: '',
  tech: 'MongoDB, Express, React, Node.js',
  github: '',
  demo: '',
  notes: '',
  deadline: '',
  tasks: [],
})
export const goal = () => ({ id: id(), title: '', track: 'Other', minutes: 30, done: false })
export function key(url) {
  if (!url) return ''
  const u = new URL(url)
  const path = u.pathname.toLowerCase().replace(/\/+$/, '')
  return (
    u.hostname.replace(/^www\./, '') +
    (path.match(/^\/problems\/[^/]+/)?.[0] || path) +
    (path.includes('prep-hub') ? u.search : '')
  )
}
export function sameProblem(a, b) {
  const title = (s) =>
    s
      .toLowerCase()
      .trim()
      .replace(/[\s_-]+/g, ' ')
  return (
    title(a.title) === title(b.title) ||
    [a.url, a.alternate].some((u) => u && [b.url, b.alternate].some((v) => v && key(u) === key(v)))
  )
}
