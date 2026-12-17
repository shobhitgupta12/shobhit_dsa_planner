import React, { useEffect, useState, useRef } from 'react'
import { RefreshCw } from 'lucide-react'
import { Dialog, External, useOS } from './ui'
import { SHEET } from '../shared/data'
import { readSheet } from '../tuf-sync/reader'
import { matchSheet, mergeSheet } from './sync'

export default function TufSync() {
  const { data, save, fail, preview, open, busy } = useOS()
  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState([])
  const [waiting, setWaiting] = useState(false)
  const [overlap, setOverlap] = useState(null)
  const [request] = useState(() => crypto.randomUUID())
  const hasHelper = document.documentElement.dataset.preposTuf === '1'
  const timer = useRef()
  const max = Math.min(selected.length, data.settings.prior)
  function accept(payload) {
    setWaiting(false)
    try {
      if (payload?.error) throw Error(payload.error)
      const matches = matchSheet(data.problems, payload?.solved)
      setResult(matches)
      setSelected(matches.items.map((p) => p.id))
      setOverlap(null)
      fail('')
    } catch (e) {
      fail(e.message)
    }
  }
  useEffect(() => {
    function receive(e) {
      if (
        e.origin !== location.origin ||
        e.source !== window ||
        e.data?.type !== 'prepos-tuf-result' ||
        e.data.request !== request ||
        !timer.current
      )
        return
      clearTimeout(timer.current)
      timer.current = null
      accept(e.data.result)
    }
    window.addEventListener('message', receive)
    return () => {
      window.removeEventListener('message', receive)
      clearTimeout(timer.current)
    }
  }, [request, data])
  function start() {
    setWaiting(true)
    fail('')
    timer.current = setTimeout(() => {
      timer.current = null
      setWaiting(false)
      fail('No response from the helper. Reload PrepOS or choose a saved sheet.')
    }, 25000)
  }
  async function read(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    if (file.size > 18000000) return fail('Choose a sheet smaller than 18 MB.')
    try {
      accept(readSheet(await file.text()))
    } catch {
      fail('Could not read that page. Save the signed-in A2Z sheet as HTML only and retry.')
    }
  }
  function apply() {
    try {
      const next = mergeSheet(data, selected, overlap ?? max)
      save(next, 'workspace', 'PUT', selected.length + ' A2Z entries marked complete')
    } catch (e) {
      fail(e.message)
    }
  }
  if (preview)
    return (
      <Dialog title="Sync from TUF">
        <p>Sign in to your private PrepOS workspace before importing checked entries.</p>
        <button type="button" className="primary" onClick={() => open('signin')}>
          Sign in
        </button>
      </Dialog>
    )
  return (
    <Dialog
      title="Sync from TUF"
      onSubmit={selected.length ? apply : undefined}
      submit={'Mark ' + selected.length + ' complete'}
    >
      {!result ? (
        <>
          <p>
            Use the browser where you’re signed in to{' '}
            <External href={SHEET}>Striver’s A2Z sheet</External>. Only confirmed matches will be saved
            to PrepOS.
          </p>
          {hasHelper ? (
            <button
              type="button"
              className="primary"
              data-tuf-request={request}
              disabled={waiting}
              onClick={start}
            >
              <RefreshCw size={16} />
              {waiting ? 'Reading A2Z sheet…' : 'Fetch checked problems'}
            </button>
          ) : null}
          <div className="inset stack">
            <h3>Import a saved sheet</h3>
            <p>
              Reload the signed-in sheet. Press Ctrl+S and choose “Webpage, HTML only”. Select that file
              below. The page stays on your device.
            </p>
            <input
              aria-label="Saved A2Z sheet"
              type="file"
              accept=".html,.htm"
              disabled={waiting}
              onChange={read}
            />
          </div>
          {!hasHelper && (
            <details>
              <summary className="link cursor-pointer">Set up direct sync in Brave or Chrome</summary>
              <p className="mt-3">
                Open Manage extensions and enable Developer mode. Select Load unpacked and choose the
                tuf-sync folder in your PrepOS project. Reload this tab to enable fetching directly.
              </p>
            </details>
          )}
        </>
      ) : (
        <>
          <div role="status">
            <h3>{result.items.length} new matches</h3>
            <p>
              {result.already} already complete · {result.skipped} unmatched or ambiguous
            </p>
          </div>
          {result.items.length > 0 ? (
            <>
              <p>
                Check the list against your TUF account. Missing dates stay blank and won’t add to
                today’s streak. Existing notes and reviews stay intact.
              </p>
              <label className="inline">
                <input
                  type="checkbox"
                  checked={selected.length === result.items.length}
                  onChange={(e) => {
                    setSelected(e.target.checked ? result.items.map((x) => x.id) : [])
                    setOverlap(null)
                  }}
                />
                Select all ({selected.length})
              </label>
              <div className="inset stack max-h-60 overflow-y-auto">
                {result.items.map((p) => (
                  <label className="inline" key={p.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(p.id)}
                      onChange={(e) => {
                        setSelected(
                          e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id),
                        )
                        setOverlap(null)
                      }}
                    />
                    {p.title}
                  </label>
                ))}
              </div>
              {max > 0 && (
                <label>
                  Selected solves already in your earlier credit
                  <input
                    type="number"
                    value={overlap ?? max}
                    min="0"
                    max={max}
                    required
                    onChange={(e) => setOverlap(e.target.value === '' ? '' : Number(e.target.value))}
                  />
                  <small>
                    This amount will be subtracted from your {data.settings.prior} unnamed solves.
                  </small>
                </label>
              )}
            </>
          ) : (
            <p>Nothing to add. Existing checkmarks are unchanged.</p>
          )}
          <button
            type="button"
            disabled={busy}
            className="link"
            onClick={() => {
              setSelected([])
              setResult(null)
              fail('')
            }}
          >
            Check another sheet
          </button>
        </>
      )}
    </Dialog>
  )
}
