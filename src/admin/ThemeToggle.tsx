import { Moon, Sun } from 'lucide-react'
import type { AdminTheme } from './useAdminTheme'

export function ThemeToggle({ theme, onToggle }: { theme: AdminTheme; onToggle: () => void }) {
  const dark = theme === 'dark'
  const label = dark ? 'حالت روشن' : 'حالت تاریک'

  return (
    <button
      type="button"
      className="wom-wpbar__link wom-theme-toggle"
      onClick={onToggle}
      aria-pressed={dark}
      aria-label={`${label} پنل`}
      title={`${label} پنل`}
    >
      {dark ? <SunIcon /> : <MoonIcon />}
      <span>{dark ? 'روشن' : 'تاریک'}</span>
    </button>
  )
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  )
}
