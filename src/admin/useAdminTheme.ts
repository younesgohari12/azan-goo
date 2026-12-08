import { useCallback, useEffect, useState } from 'react'

export type AdminTheme = 'light' | 'dark'

const STORAGE_KEY = 'wom-admin-theme'

function readStoredTheme(): AdminTheme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function systemTheme(): AdminTheme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * Admin panel colour scheme. Persisted in localStorage and reflected on
 * <html> so the shell behind the panel and the native form controls follow
 * the chosen theme; it is removed on unmount, keeping the storefront light.
 */
export function useAdminTheme() {
  const [theme, setTheme] = useState<AdminTheme>(() => readStoredTheme() ?? systemTheme())

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') root.setAttribute('data-wom-admin-theme', 'dark')
    else root.removeAttribute('data-wom-admin-theme')
    return () => root.removeAttribute('data-wom-admin-theme')
  }, [theme])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      /* storage blocked — the theme just won't persist */
    }
  }, [theme])

  const toggle = useCallback(() => setTheme((current) => (current === 'dark' ? 'light' : 'dark')), [])

  return { theme, toggle }
}
