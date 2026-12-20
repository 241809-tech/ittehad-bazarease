const root = import.meta.env.VITE_API_URL || '/api'
export const imageURL = (path) => root + path
export function session(token) {
  if (token) sessionStorage.setItem('session', token)
  else sessionStorage.removeItem('session')
}
export async function api(path, method = 'GET', data) {
  const token = sessionStorage.getItem('session')
  const file = data instanceof FormData
  const headers = token ? { Authorization: 'Bearer ' + token } : {}
  if (data && !file) headers['Content-Type'] = 'application/json'
  const res = await fetch(root + '/' + path, {
    method,
    headers,
    body: file ? data : JSON.stringify(data),
    cache: 'no-store',
  })
  if (res.status === 401 && token) {
    session(null)
    window.dispatchEvent(new Event('expired'))
  }
  if (!res.ok) {
    const info = await res.json().catch(() => ({}))
    throw Error([info.message || 'Request failed (' + res.status + '). Try again.'].flat().join(' · '))
  }
  return res.headers.get('content-type')?.includes('image/') ? res.blob() : res.json()
}
export async function catalogue() {
  const map = new Map()
  for (let page = 1; ; page++) {
    const items = await api('products?limit=100&page=' + page)
    items.forEach((p) => map.set(p.id, p))
    if (items.length < 100) return [...map.values()]
  }
}
export async function sendOnce(path, payload, field = 'request_key') {
  const key = 'retry:' + path
  const digest = Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload))),
    ),
  ).join('-')
  const last = JSON.parse(sessionStorage.getItem(key) || 'null')
  const id = last?.digest === digest ? last.id : crypto.randomUUID()
  sessionStorage.setItem(key, JSON.stringify({ id, digest }))
  const result = await api(path, 'POST', { ...payload, [field]: id })
  sessionStorage.removeItem(key)
  return result
}
