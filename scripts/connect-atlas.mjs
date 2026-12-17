import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const project = 'shobhit-prep-os'

function checkHost(host) {
  if (!/^(?:[a-z0-9-]+\.)+mongodb\.net$/i.test(host))
    throw Error('Enter only the Atlas hostname ending in .mongodb.net.')
}

export function connectionString(user, password, host) {
  checkHost(host)
  if (!user.trim() || !password || /<db_username>/i.test(user) || /<db_password>/i.test(password))
    throw Error('Use the database username and password from Atlas. Do not enter placeholders.')
  const encode = (value) =>
    encodeURIComponent(value).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16))
  return (
    'mongodb+srv://' +
    encode(user.trim()) +
    ':' +
    encode(password) +
    '@' +
    host +
    '/?retryWrites=true&w=majority'
  )
}

export function configure(uri, replace, run = spawnSync) {
  const cli = process.platform === 'win32' ? 'vercel.cmd' : 'vercel'
  const opts = { shell: true, windowsHide: true }
  // Only fixed arguments go on the command line. Pipe the URI privately and suppress CLI output.
  const result = run(
    cli + ' env add MONGODB_URI production --sensitive --yes' + (replace ? ' --force' : ''),
    { ...opts, input: uri, stdio: ['pipe', 'ignore', 'ignore'] },
  )
  if (result.status !== 0)
    throw Error(
      'Vercel did not confirm setup. Check vercel whoami and vercel env ls production. Use --replace only to update an existing URI.',
    )
  if (import.meta.main) console.log('Saved the Production secret. Deploying PrepOS…')
  const deploy = run(cli + ' deploy --prod --yes', { ...opts, stdio: 'inherit' })
  if (deploy.status !== 0)
    throw Error('Deployment failed. Retry with vercel deploy --prod after fixing the build.')
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw Error('Run npm.cmd run connect:atlas in an interactive terminal.')
  const linked = JSON.parse(readFileSync(new URL('../.vercel/project.json', import.meta.url), 'utf8'))
  if (
    linked.projectName !== project ||
    linked.projectId !== 'prj_nHDmPHOL2Ay1wy5DNTBsrdkb32wP' ||
    (process.env.VERCEL_PROJECT_ID && process.env.VERCEL_PROJECT_ID !== linked.projectId)
  )
    throw Error('This folder is not linked to the expected PrepOS project.')
  const replace = process.argv.includes('--replace')
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  let host
  try {
    host = (await prompt.question('Atlas cluster hostname (e.g. cluster0.example.mongodb.net): ')).trim()
  } finally {
    prompt.close()
  }
  checkHost(host)
  console.log(
    'Connecting ' +
      host +
      ' to ' +
      project +
      '. This will ' +
      (replace ? 'replace' : 'add') +
      ' MONGODB_URI and deploy to production.',
  )
  const sink = new Writable({
    write(chunk, enc, done) {
      done()
    },
  })
  const rl = createInterface({ input: process.stdin, output: sink, terminal: true, historySize: 0 })
  let uri
  try {
    process.stdout.write('Atlas database username (hidden): ')
    const user = await rl.question('')
    process.stdout.write('\nDatabase password (hidden): ')
    const password = await rl.question('')
    uri = connectionString(user, password, host)
  } finally {
    rl.close()
    process.stdout.write('\n')
  }
  configure(uri, replace)
  console.log('Sign in at https://shobhit-prep-os.vercel.app to check the Atlas connection.')
}

if (import.meta.main)
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
