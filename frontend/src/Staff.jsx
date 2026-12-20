import React, { useState } from 'react'
import { NavLink, Link, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Shirt,
  ScanLine,
  Package,
  Truck,
  Receipt,
  Users,
  Contact,
  ChartColumn,
  LogOut,
  Menu,
} from 'lucide-react'
import { useShop, Brand, Form, Field, Wait } from './shared'
import { api, session } from './api'
import Counter from './Counter'
import { Products, Inventory } from './Products'
import { Orders, Sales, People } from './Orders'
import Reports from './Reports'
function Login() {
  const { setUser } = useShop()
  const go = useNavigate()
  async function login(data) {
    const result = await api('auth/login', 'POST', data)
    session(result.access_token)
    setUser(result.user)
    go(result.user.role === 'Owner' ? '/staff' : '/staff/counter', { replace: true })
  }
  return (
    <div className="login">
      <div className="panel">
        <Link to="/">
          <Brand />
        </Link>
        <h2>Staff sign in</h2>
        <Form save={login}>
          <Field label="Email" name="email" type="email" autoComplete="username" />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            minLength={10}
            maxLength={72}
          />
          <button className="primary">Sign in</button>
        </Form>
        <Link to="/">Back to store</Link>
      </div>
    </div>
  )
}
const pages = [
  ['', 'Overview', LayoutDashboard, <Reports />],
  ['products', 'Products', Shirt, <Products />],
  ['inventory', 'Inventory', Package, <Inventory />],
  ['orders', 'Orders', Truck, <Orders />],
  ['counter', 'Counter sale', ScanLine, <Counter />],
  ['sales', 'Sales', Receipt, <Sales />],
  ['customers', 'Customers', Contact, <People />],
  ['workers', 'Workers', Users, <People workers />],
  ['reports', 'Reports', ChartColumn, <Reports detailed />],
]
export default function Staff() {
  const { user, logout } = useShop()
  const [open, toggle] = useState(false)
  if (user === undefined) return <Wait />
  if (!user) return <Login />
  const access = pages.filter(([id]) => user.role === 'Owner' || id === 'counter')
  return (
    <div className="office">
      <aside>
        <Link to="/">
          <Brand />
        </Link>
        <button className="mobile icon" aria-label="Staff menu" onClick={() => toggle(!open)}>
          <Menu />
        </button>
        <nav className={open ? 'open' : ''}>
          {access.map(([path, title, Icon]) => (
            <NavLink
              end
              key={path}
              to={path ? '/staff/' + path : '/staff'}
              onClick={() => toggle(false)}
            >
              <Icon />
              {title}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="desk">
        <div className="top">
          <Link to="/">View store ↗</Link>
          <span>
            {user.name} · {user.role}
          </span>
          <button className="plain" onClick={logout}>
            <LogOut />
            Sign out
          </button>
        </div>
        <Routes>
          {access.map(([path, title, icon, page]) => (
            <Route
              key={path}
              path={path || '/'}
              element={
                <div key={path}>
                  <small>ITTEHAD FASHION / {user.role}</small>
                  <h1>{title}</h1>
                  {page}
                </div>
              }
            />
          ))}
          <Route
            path="*"
            element={<Navigate replace to={user.role === 'Owner' ? '/staff' : '/staff/counter'} />}
          />
        </Routes>
      </div>
    </div>
  )
}
