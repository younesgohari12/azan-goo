import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom'
import { ToastProvider } from './components/ui'

/**
 * Route-level code splitting keeps the admin bundle and the customer bundle
 * apart — the plugin must never load admin assets on a public shop page.
 */
const AdminLayout = lazy(() => import('./admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
const OverviewPage = lazy(() => import('./admin/pages/Overview').then((m) => ({ default: m.OverviewPage })))
const MessengersPage = lazy(() => import('./admin/pages/Messengers').then((m) => ({ default: m.MessengersPage })))
const NotificationsPage = lazy(() =>
  import('./admin/pages/Notifications').then((m) => ({ default: m.NotificationsPage })),
)
const SmsPage = lazy(() => import('./admin/pages/Sms').then((m) => ({ default: m.SmsPage })))
const StaffPage = lazy(() => import('./admin/pages/Staff').then((m) => ({ default: m.StaffPage })))
const ReportsPage = lazy(() => import('./admin/pages/Reports').then((m) => ({ default: m.ReportsPage })))
const DiagnosticsPage = lazy(() => import('./admin/pages/Diagnostics').then((m) => ({ default: m.DiagnosticsPage })))
const SettingsPage = lazy(() => import('./admin/pages/Settings').then((m) => ({ default: m.SettingsPage })))
const SetupWizard = lazy(() => import('./wizard/SetupWizard').then((m) => ({ default: m.SetupWizard })))
const CustomerDemo = lazy(() => import('./customer/CustomerDemo').then((m) => ({ default: m.CustomerDemo })))

function RouteFallback() {
  return (
    <div className="wom" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <span className="wom-spinner wom-spinner--lg" style={{ color: 'var(--wom-brand)' }} aria-hidden="true" />
        <span style={{ fontSize: 12, color: 'var(--wom-text-muted)' }}>در حال بارگذاری…</span>
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div className="wom" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
        <h1>صفحه پیدا نشد</h1>
        <p>این آدرس در پیش‌نمایش طراحی وجود ندارد.</p>
        <Link className="wom-btn wom-btn--primary" to="/admin/overview">
          بازگشت به نمای کلی
        </Link>
      </div>
    </div>
  )
}

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Navigate to="/admin/overview" replace />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="/admin/overview" replace />} />
              <Route path="overview" element={<OverviewPage />} />
              <Route path="messengers" element={<MessengersPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="sms" element={<SmsPage />} />
              <Route path="staff" element={<StaffPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="diagnostics" element={<DiagnosticsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="/setup" element={<SetupWizard />} />
            <Route path="/shop" element={<CustomerDemo />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ToastProvider>
  )
}
