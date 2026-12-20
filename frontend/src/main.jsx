import React, { useState, useEffect, useRef, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { Context, Wait } from './shared'
import { api, catalogue, session } from './api'
import Store from './Store'
import Staff from './Staff'
import './style.css'

function App() {
  const loc = useLocation()
  const [products, setProducts] = useState([]),
    [shop, setShop] = useState(),
    [error, fail] = useState('')
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('bag') || '[]'))
  const [user, setUser] = useState(undefined),
    [toast, say] = useState('')
  const version = useRef(0)
  const logout = () => {
    session(null)
    setUser(null)
  }
  const refresh = useCallback(async () => {
    const id = ++version.current
    const [list, info] = await Promise.all([catalogue(), api('shop')])
    if (id === version.current) {
      setProducts(list)
      setShop(info)
      fail('')
    }
    return list
  }, [])
  async function run(fn) {
    try {
      return await fn()
    } catch (err) {
      say(err.message || 'Could not connect. Please try again.')
    }
  }
  useEffect(() => {
    localStorage.setItem('bag', JSON.stringify(cart))
  }, [cart])
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => say(''), 4600)
      return () => clearTimeout(timer)
    }
  }, [toast])
  useEffect(() => {
    window.addEventListener('expired', logout)
    if (sessionStorage.getItem('session')) api('auth/me').then(setUser).catch(logout)
    else setUser(null)
    return () => window.removeEventListener('expired', logout)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  const retry = () => refresh().catch((e) => fail(e.message))
  useEffect(() => {
    retry()
    window.addEventListener('focus', retry)
    return () => window.removeEventListener('focus', retry)
  }, [loc.pathname])
  return (
    <Context.Provider
      value={{ products, shop, cart, setCart, user, setUser, logout, run, say, refresh }}
    >
      {toast && (
        <button className="toast" role="alert" onClick={() => say('')}>
          {toast} ×
        </button>
      )}
      {!shop ? (
        <Wait load={{ error, refresh: retry }} />
      ) : (
        <>
          <Routes>
            <Route path="/staff/*" element={<Staff />} />
            <Route path="/*" element={<Store />} />
          </Routes>
          {error && (
            <button className="toast" onClick={retry}>
              Offline · Retry
            </button>
          )}
        </>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
