import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import '../styles/admin.css'
import { Sidebar } from './Sidebar'
import { WpBar, WpRail } from './PageHeader'

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  return (
    <div className="wom-admin">
      <WpBar onMenu={() => setMobileOpen((v) => !v)} />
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
