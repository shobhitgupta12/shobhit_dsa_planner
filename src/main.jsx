import React, { lazy, Suspense, useEffect, useState, useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation, Link } from 'react-router-dom'
import {
  LayoutDashboard,
  Map,
  CalendarDays,
  CodeXml,
  Blocks,
  BookOpen,
  BrainCircuit,
  ListChecks,
  History,
  ChartNoAxesCombined,
  Settings,
  PanelLeft,
  Bell,
  Plus,
  ChevronsUpDown,
  DatabaseZap,
  CloudCheck,
  X,
} from 'lucide-react'
import { today, format, overview } from '../shared/planner'
import { Context, Dialog, Btn } from './ui'
import Dashboard from './Dashboard'
import { Study, Learning, Projects, Revisions, SettingsPage, Modal } from './Trackers'
import { Planner, Roadmap } from './Planner'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './styles.css'
const Analytics = lazy(() => import('./Analytics'))
const A2ZPlanner = lazy(() => import('./A2ZPlanner'))
const pages = [
  ['Dashboard', LayoutDashboard, Dashboard, '/'],
  ['Roadmap', Map, Roadmap, '/roadmap'],
  ['Study planner', CalendarDays, Planner, '/planner'],
  ['A2Z planner', ListChecks, A2ZPlanner, '/a2z'],
  ['DSA tracker', CodeXml, Study, '/dsa'],
  ['MERN projects', Blocks, Projects, '/projects'],
  ['Core CS', BookOpen, Study, '/cs'],
  ['SQL & AI', BrainCircuit, Learning, '/sql-ai'],
  ['Revisions', History, Revisions, '/revisions'],
  ['Analytics', ChartNoAxesCombined, Analytics, '/analytics'],
  ['Settings', Settings, SettingsPage, '/settings'],
]
async function request(path = 'workspace', opts = {}) {
  let r
  try {
    r = await fetch('/api/' + path, { ...opts, credentials: 'same-origin', redirect: 'error' })
  } catch {
    throw Error('API unreachable. Check that the Express server is running.')
  }
  const json = await r.json().catch(() => null)
  if (!r.ok || !json)
    throw Error(json?.error || 'Cannot reach PrepOS. Start the API with npm run dev and retry.')
  return json
}
function SignIn({ onSubmit }) {
  const [key, set] = useState('')
  return (
    <Dialog title="Private workspace" submit="Sign in" onSubmit={() => onSubmit(key)}>
      <label>
        Owner key
        <input
          required
          type="password"
          name="owner"
          autoComplete="current-password"
          value={key}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <p>
        Stay signed in on this browser for 90 days. Using the planner renews your session. On shared
        devices, sign out in Settings.
      </p>
    </Dialog>
  )
}
function App() {
  const location = useLocation()
  const [state, update] = useState(null),
    [error, fail] = useState(''),
    [modal, show] = useState(null),
    [busy, setBusy] = useState(false)
  const [toast, say] = useState(''),
    [drawer, toggle] = useState(false),
    [date, setDate] = useState(today)
  const lock = useRef(false)
  const [profile, setProfile] = useState(null)
  function refresh() {
    request('profile')
      .then((p) => setProfile(p))
      .catch(() => setProfile((old) => ({ ...old, stale: true })))
  }
  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 900000)
    return () => clearInterval(t)
  }, [])
  const data = state?.data
  const stats = useMemo(() => data && overview(data, date), [data, date])
  const load = () => {
    fail('')
    request()
      .then(update)
      .catch((e) => fail(e.message))
  }
  useEffect(() => {
    // Remove the tab-only key kept by older clients.
    try {
      window.sessionStorage.removeItem('prepos-owner')
    } catch {}
    load()
    const timer = setInterval(() => setDate(today()), 30000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!state?.signedIn) return
    const reload = () => window.location.reload()
    const restored = (event) => {
      if (event.persisted) reload()
    }
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('prepos-logout') : null
    if (channel) channel.onmessage = reload
    window.addEventListener('pageshow', restored)
    return () => {
      window.removeEventListener('pageshow', restored)
      channel?.close()
    }
  }, [state?.signedIn])
  useEffect(() => {
    toggle(false)
    show(null)
    window.scrollTo(0, 0)
  }, [location])
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => say(''), 2500)
      return () => clearTimeout(timer)
    }
  }, [toast])
  async function signIn(key) {
    setBusy(true)
    fail('')
    try {
      await request('session', {
        method: 'POST',
        headers: { 'X-PrepOS': '1', Authorization: 'Bearer ' + key.trim() },
      })
      const next = await request()
      if (!next.signedIn) throw Error('Allow cookies for this site, then sign in again.')
      update(next)
      close()
    } catch (e) {
      fail(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function signOut() {
    if (busy) return
    setBusy(true)
    try {
      await request('session', { method: 'DELETE', headers: { 'X-PrepOS': '1' } })
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('prepos-logout')
        channel.postMessage('signed-out')
        channel.close()
      }
      window.location.reload()
    } catch (e) {
      fail('Could not sign out. ' + e.message)
      setBusy(false)
    }
  }
  function open(type, options = {}) {
    fail('')
    show({ type, ...options })
  }
  function close() {
    if (!lock.current) {
      show(null)
      fail('')
    }
  }
  async function save(payload, path = 'workspace', method = 'PUT', message = 'Changes saved') {
    if (state.preview) {
      fail(
        state.configured
          ? 'Sign in to save changes.'
          : 'MongoDB Atlas is not connected. This public preview cannot save changes.',
      )
      return
    }
    if (lock.current) return
    lock.current = true
    setBusy(true)
    fail('')
    try {
      const next = await request(path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'If-Match': String(state.revision),
          'X-PrepOS': '1',
        },
        body: JSON.stringify(payload),
      })
      update(next)
      show(null)
      say(message)
    } catch (e) {
      fail(e.message)
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  function put(field, item) {
    const exists = data[field].some((i) => i.id === item.id)
    return save(item, exists ? field + '/' + item.id : field, exists ? 'PUT' : 'POST')
  }
  function remove(field, item, action) {
    open('confirm', {
      title: 'Delete ' + (item.title || item.id) + '?',
      detail: 'This removes the entry and its associated history.',
      action: action || (() => save(undefined, field + '/' + item.id, 'DELETE', 'Entry removed')),
    })
  }
  if (!data)
    return (
      <div className="center">
        <div className="panel max-w-md stack">
          <DatabaseZap size={32} />
          <h2>{error ? 'Connection failed' : 'Opening PrepOS…'}</h2>
          {error && (
            <>
              <p role="alert">{error}</p>
              <button className="primary" onClick={load}>
                Retry connection
              </button>
            </>
          )}
        </div>
      </div>
    )
  const due = stats.due.filter((x) => x.due <= date).length
  return (
    <Context.Provider
      value={{
        data,
        stats,
        date,
        open,
        close,
        put,
        save,
        remove,
        busy,
        modal,
        error,
        fail,
        profile,
        refresh,
        signOut: state.signedIn ? signOut : null,
        preview: state.preview,
      }}
    >
      <div className={'shell ' + (drawer ? 'switched' : '')}>
        <a className="skip" href="#content">
          Skip to main content
        </a>
        {drawer && (
          <button className="shade" aria-label="Close navigation" onClick={() => toggle(false)} />
        )}
        <aside>
          <Link to="/" className="brand">
            <img width="36" height="36" src="/logo.svg" alt="" />
            Prep<span>OS</span>
          </Link>
          <nav>
            {pages.map(([label, Icon, , path], i) => (
              <React.Fragment key={path}>
                {{ 0: 'Workspace', 4: 'Trackers', 9: 'Insights' }[i] && (
                  <small>{{ 0: 'Workspace', 4: 'Trackers', 9: 'Insights' }[i]}</small>
                )}
                <NavLink to={path}>
                  <Icon size={19} />
                  {label}
                  {path === '/revisions' && due > 0 && <span className="pill ml-auto">{due}</span>}
                </NavLink>
              </React.Fragment>
            ))}
          </nav>
          <Link to="/settings" className="user">
            <b>SG</b>
            <div>
              Shobhit Gupta<p>Personal workspace</p>
            </div>
            <ChevronsUpDown size={16} />
          </Link>
        </aside>
        <main>
          <header>
            <div className="flex items-center gap-3">
              <Btn icon={PanelLeft} title="Toggle navigation" onClick={() => toggle(!drawer)} />
              <strong>{pages.find((p) => p[3] === location.pathname)?.[0]}</strong>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/planner" className="date">
                <CalendarDays size={16} />
                {format(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
              </Link>
              <Link
                to="/revisions"
                className="icon relative"
                title="Revision reminders"
                aria-label="Revision reminders"
              >
                <Bell size={19} />
                {!!due && <i className="dot" />}
              </Link>
              <button className="primary" onClick={() => open('log')}>
                <Plus size={18} />
                Log progress
              </button>
            </div>
          </header>
          <div className="content" id="content" tabIndex={-1}>
            {state.preview && (
              <div className="preview between">
                <span>
                  {state.configured
                    ? 'Public preview · Sign in for personal progress'
                    : 'Read-only preview · Connect MongoDB Atlas to enable saves'}
                </span>
                <button className="link" onClick={() => open('signin')}>
                  Sign in
                </button>
              </div>
            )}
            <Suspense fallback={<p>Loading…</p>}>
              <Routes>
                {pages.map(([, , Page, path]) => (
                  <Route key={path} path={path} element={<Page key={path} cs={path === '/cs'} />} />
                ))}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </div>
        </main>
      </div>
      {modal?.type === 'signin' ? (
        <SignIn onSubmit={signIn} />
      ) : modal?.type === 'confirm' ? (
        <Dialog title={modal.title} submit={modal.submit || 'Delete'} onSubmit={modal.action}>
          <p>{modal.detail}</p>
        </Dialog>
      ) : (
        modal && <Modal key={modal.type} />
      )}
      {error && !modal && (
        <div role="alert" className="toast error">
          {error}
          <Btn title="Dismiss" icon={X} onClick={() => fail('')} />
        </div>
      )}
      {toast && !modal && (
        <div role="status" className="toast">
          <CloudCheck size={17} />
          {toast}
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
