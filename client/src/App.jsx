import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import StaticPage from './components/StaticPage.jsx'

const routes = {
  '/': 'homepage.html', '/home': 'homepage.html', '/courses': 'course-catalogue.html',
  '/community': 'community.html', '/duas': 'duas.html', '/fatwa': 'fatwa.html',
  '/hifz': 'hifz-tracker.html', '/hijri': 'hijri-calendar.html', '/lesson': 'lesson-player.html',
  '/login': 'login.html', '/marketplace': 'marketplace.html', '/mushaf': 'mushaf.html',
  '/practice': 'practice-hub.html', '/profile': 'profile.html', '/signup': 'signup.html',
  '/zakat': 'zakat-calculator.html', '/teacher-dashboard': 'teacher-dashboard.html',
  '/teacher-profile': 'teacher-profile.html', '/vendor-dashboard': 'vendor-dashboard.html',
  '/admin-dashboard': 'admin-dashboard.html', '/vendor-profile': 'vendor-profile.html',
  '/admin-profile': 'admin-profile.html', '/ai-assistant': 'ai-assistant.html',
  '/sharia-audit-advisory': 'sharia-audit-advisory.html', '/zakat-management': 'zakat-management.html',
  '/corporate-trainings': 'corporate-trainings.html', '/enquiry': 'service-enquiry.html',
}

const requiredRoles = {
  '/profile': ['STUDENT', 'BUYER'], '/hifz': ['STUDENT', 'BUYER'],
  '/teacher-dashboard': ['TUTOR'], '/teacher-profile': ['TUTOR'],
  '/vendor-dashboard': ['VENDOR'], '/vendor-profile': ['VENDOR'],
  '/admin-dashboard': ['ADMIN'], '/admin-profile': ['ADMIN'],
}

function App() {
  const [path, setPath] = useState(window.location.pathname)
  const [access, setAccess] = useState(null)
  const roles = requiredRoles[path]

  useEffect(() => {
    if (!roles) return
    const controller = new AbortController()
    async function checkAccess() {
      const storage = sessionStorage.getItem('zf_token') ? sessionStorage : localStorage
      const token = storage.getItem('zf_token')
      if (!token) {
        window.location.replace('/login')
        return
      }
      const response = await fetch('/api/auth/me', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      if (response.status === 401 || response.status === 403) {
        storage.removeItem('zf_token')
        storage.removeItem('zf_session')
        window.location.replace('/login')
        return
      }
      if (!response.ok) throw new Error('Unable to verify the session')
      const result = await response.json()
      if (controller.signal.aborted) return
      if (result.success !== true) throw new Error('Invalid account response')
      if (!roles.includes(result.data?.role)) {
        setAccess({ path, message: 'This page is unavailable for your account.' })
        return
      }
      setAccess({ path })
    }
    checkAccess().catch(() => {
      if (!controller.signal.aborted) setAccess({ path, message: 'Unable to verify your session. Please reload to try again.' })
    })
    return () => {
      controller.abort()
      setAccess(null)
    }
  }, [path, roles])

  useEffect(() => {
    // Keeps the app in sync when the user uses the browser's back/forward buttons.
    const onPopState = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const page = routes[path] ?? 'homepage.html'
  if (roles && (access?.path !== path || access.message)) {
    return <main><p role="status">{access?.path === path ? access.message : 'Checking your session…'}</p><a href="/login">Go to sign in</a></main>
  }
  return <motion.main initial={false}><StaticPage key={path} page={page} onNavigate={setPath} /></motion.main>
}

export default App
