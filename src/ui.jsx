import React, { useContext, createContext, useState, useEffect, useRef } from 'react'
import {
  Check,
  X,
  ArrowUpRight,
  CodeXml,
  Layers,
  BookOpen,
  RotateCcw,
  CircleDot,
  Database,
  ChartSpline,
  Network,
  BrainCircuit,
  Bot,
  Pencil,
  Trash2,
  Plus,
} from 'lucide-react'
export const Context = createContext(null)
export const useOS = () => useContext(Context)
export const tones = ['purple', 'cyan', 'amber', 'pink', 'green', 'blue']
export const icons = {
  DSA: CodeXml,
  MERN: Layers,
  'Core CS': BookOpen,
  Revision: RotateCcw,
  Study: CircleDot,
  Other: CircleDot,
  SQL: Database,
  'Data science': ChartSpline,
  'Machine learning': Network,
  'Deep learning': BrainCircuit,
  'AI engineering': Bot,
}
export function Mark({
  track,
  icon: Icon = icons[track],
  color = tones[Object.keys(icons).indexOf(track) % tones.length],
}) {
  return (
    <span className={'mark ' + color}>
      <Icon size={20} />
    </span>
  )
}
export function Progress({ value, color = 'purple' }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin="0"
      aria-valuemax="100"
      className={'bar ' + color}
    >
      <i style={{ width: value + '%' }} />
    </div>
  )
}
export function CheckBox({ done, onClick, label, disabled }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      role="checkbox"
      aria-checked={!!done}
      className={'check ' + (done ? 'checked' : '')}
      onClick={onClick}
    >
      {done && <Check size={14} strokeWidth={3} />}
    </button>
  )
}
export function Btn({ icon: Icon, title, ...props }) {
  return (
    <button type="button" className="icon" title={title} aria-label={title} {...props}>
      <Icon size={17} />
    </button>
  )
}
export function Actions({ edit, remove }) {
  return (
    <div className="flex">
      <Btn icon={Pencil} title="Edit" onClick={edit} />
      <Btn icon={Trash2} title="Delete" onClick={remove} />
    </div>
  )
}
export function Add({ children, onClick }) {
  return (
    <button className="primary" onClick={onClick}>
      <Plus size={17} />
      {children}
    </button>
  )
}
export function External({ href, children }) {
  return href ? (
    <a className="link" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={14} />
    </a>
  ) : null
}
export function Head({ title, sub, children }) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={'panel ' + className}>
      {title && (
        <div className="between mb-4">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
export function Select({ label, value, onChange, options }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  )
}
export function Field({ label, field, obj, set, options, type = 'text', ...props }) {
  const value = obj[field],
    change = (v) => set({ ...obj, [field]: v })
  if (type === 'checkbox')
    return (
      <label className="inline">
        <input type="checkbox" checked={value} onChange={(e) => change(e.target.checked)} {...props} />
        {label}
      </label>
    )
  const Tag = type === 'area' ? 'textarea' : 'input'
  return (
    <label>
      {label}
      {options ? (
        <Select label={label} value={value} options={options} onChange={change} />
      ) : (
        <Tag
          name={field}
          autoComplete="off"
          type={type}
          value={type === 'date' && value === 'undated' ? '' : value}
          onChange={(e) =>
            change(type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value)
          }
          {...props}
        />
      )}
    </label>
  )
}
export function Dialog({ title, children, onSubmit, submit = 'Save changes' }) {
  const { close, busy, error } = useOS()
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-label={title}
    >
      <div className="between mb-5">
        <h2>{title}</h2>
        <Btn icon={X} onClick={close} title="Close" />
      </div>
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.()
        }}
      >
        <div className="stack">{children}</div>
        {error && (
          <p className="error mt-3" role="alert">
            {error}
          </p>
        )}
        {onSubmit && (
          <div className="flex justify-end gap-2 mt-6">
            <button type="button" onClick={close} className="secondary">
              Cancel
            </button>
            <button className="primary" disabled={busy}>
              {busy ? 'Saving…' : submit}
            </button>
          </div>
        )}
      </form>
    </dialog>
  )
}
export function Editor({ initial, title, fields, children, onSave, submit }) {
  const [item, set] = useState(initial)
  return (
    <Dialog title={title} onSubmit={() => onSave(item)} submit={submit}>
      {fields.map(([field, label, kind = 'text', props = {}]) => (
        <Field
          key={field}
          obj={item}
          set={set}
          field={field}
          label={label}
          {...(Array.isArray(kind) ? { options: kind } : { type: kind })}
          {...props}
        />
      ))}
      {children?.(item, set)}
    </Dialog>
  )
}
