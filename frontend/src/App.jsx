import { useCallback, useState } from 'react'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import CompanySignup from './pages/CompanySignup.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import ResetPassword from './pages/ResetPassword.jsx'
import Portal from './pages/Portal.jsx'
import './App.css'

function App() {
  const [session, setSession] = useState(() => {
    try {
      const token = localStorage.getItem('expense-token')
      const user = JSON.parse(localStorage.getItem('expense-user') || 'null')
      if (!token || !user) return null
      if (user.role === 'Accountant') user.role = 'Accounts'
      return { token, user }
    } catch {
      return null
    }
  })

  const handleAuthenticated = (result) => {
    localStorage.setItem('expense-token', result.token)
    localStorage.setItem('expense-user', JSON.stringify(result.user))
    window.history.replaceState(null, '', '/')
    setSession({ token: result.token, user: result.user })
  }

  const handleUserUpdate = useCallback((user) => {
    localStorage.setItem('expense-user', JSON.stringify(user))
    setSession((current) => current ? { ...current, user } : current)
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('expense-token')
    localStorage.removeItem('expense-user')
    setSession(null)
    window.history.replaceState(null, '', '/login')
  }

  if (window.location.pathname === '/forgot-password') return <ForgotPassword />
  if (window.location.pathname === '/reset-password') return <ResetPassword />
  if (window.location.pathname === '/company-signup') {
    return <CompanySignup onAuthenticated={handleAuthenticated} />
  }

  if (session) {
    return <Portal session={session} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
  }

  if (window.location.pathname === '/signup') {
    return <Signup onAuthenticated={handleAuthenticated} />
  }
  return <Login onAuthenticated={handleAuthenticated} />
}

export default App
