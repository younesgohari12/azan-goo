import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import '../styles/admin.css'
import { Sidebar } from './Sidebar'
import { WpBar, WpRail } from './PageHeader'
import { useAdminTheme } from './useAdminTheme'

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { theme, toggle: toggleTheme } = useAdminTheme()
  const location = useLocation()

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  return (
    <div className="wom-admin" data-wom-theme={theme}>
      <WpBar onMenu={() => setMobileOpen((v) => !v)} theme={theme} onToggleTheme={toggleTheme} />
      <div className="wom-admin__body">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} mobileOpen={mobileOpen} />
        {mobileOpen && (
          <button
            type="button"
            className="wom-sidebar-backdrop"
            aria-label="بستن منو"
            onClick={() => setMobileOpen(false)}
          />
        )}
        <main className="wom-main">
          <div className="wom-main__inner">
            <Outlet />
          </div>
        </main>
        <WpRail />
      </div>
    </div>
  )
}
