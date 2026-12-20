import React, { useState, useContext, useEffect, useRef, createContext } from 'react'
import { api, imageURL } from './api'
import { Shirt } from 'lucide-react'
export const Context = createContext()
export const useShop = () => useContext(Context)
export function useLoad(path) {
  const [state, set] = useState({})
  const [rev, bump] = useState(0)
  const refresh = () => bump((n) => n + 1)
  useEffect(() => {
    let alive = true
    if (path)
      api(path)
        .then((data) => alive && set({ path, data }))
        .catch((e) => alive && set({ path, error: e.message }))
    return () => {
      alive = false
    }
  }, [path, rev])
  return { ...(state.path === path ? state : {}), refresh }
}
export function Wait({ load }) {
  return load?.error ? (
    <div role="alert">
      {load.error} <button onClick={load.refresh}>Retry</button>
    </div>
  ) : (
    <div className="skeleton" aria-label="Loading" role="status" />
  )
}
export function Action({ onClick, children, ...props }) {
  const [busy, set] = useState(false)
  const { run } = useShop()
  return (
    <button
      type="button"
      {...props}
      disabled={busy || props.disabled}
      onClick={() => {
        set(true)
        run(onClick).finally(() => set(false))
      }}
    >
      {busy ? 'Working…' : children}
    </button>
  )
}
export function Form({ save, children, ...props }) {
  const [busy, set] = useState(false)
  const { run } = useShop()
  const guard = useRef(false)
  return (
    <form
      {...props}
      onSubmit={(e) => {
        e.preventDefault()
        if (guard.current) return
        const form = e.currentTarget,
          data = Object.fromEntries(new FormData(form))
        guard.current = true
        set(true)
        run(() => save(data, form)).finally(() => {
          guard.current = false
          set(false)
        })
      }}
    >
      <fieldset disabled={busy}>{children}</fieldset>
    </form>
  )
}
export function Field({ label, name, options, value, optional = false, ...rest }) {
  const attrs = { name, required: !optional, defaultValue: value ?? '', ...rest }
  return (
    <label>
      {label}
      {options ? (
        <select {...attrs}>
          {options.map((o) => (
            <option key={o.id ?? o} value={o.id ?? o}>
              {o.name ?? o}
            </option>
          ))}
        </select>
      ) : (
        <input {...attrs} />
      )}
    </label>
  )
}
export function Grid({ heads, rows }) {
  if (!rows.length) return <p className="empty">No records to show.</p>
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
const demo = {
  'IF-1024-M': ['Sage', 0],
  'IF-1024-L': ['Rose', 3],
  'IF-1120-M': ['Indigo', 2],
  'IF-1205-S': ['Ivory', 1],
}
export function Photo({ p, index = 0 }) {
  const match = demo[p.sku]
  const src = p.images?.[index]?.url
    ? imageURL(p.images[index].url)
    : match?.[0] === p.colour
      ? '/look' + match[1] + '.jpg'
      : null
  return src ? (
    <img className="photo" src={src} alt={p.name + ' in ' + p.colour} />
  ) : (
    <div className="photo noimage">
      <Shirt size={40} />
      Photo unavailable
    </div>
  )
}
export function Brand() {
  return (
    <span className="brand">
      ITTEHAD<small>BAZAAREASE</small>
    </span>
  )
}
export const Status = ({ children }) => <span className={'status ' + children}>{children}</span>
export const Num = (props) => <Field type="number" min="0" step="0.01" {...props} />
