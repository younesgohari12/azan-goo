import { NavLink, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  BellRing,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  MessageSquare,
  PanelRightClose,
  Settings,
  Smartphone,
  Users,
} from 'lucide-react'
import { api } from '../data/adapter'
import { useAsync } from '../lib/hooks'
import { cn } from '../lib/format'

const navItems = [
  { to: '/admin/overview', label: 'نمای کلی', icon: LayoutDashboard },
  { to: '/admin/messengers', label: 'پیام‌رسان‌ها', icon: MessageSquare },
  { to: '/admin/notifications', label: 'اعلان‌ها و قالب پیام', icon: BellRing },
  { to: '/admin/sms', label: 'پیامک پشتیبان', icon: Smartphone },
  { to: '/admin/staff', label: 'مدیران فروشگاه', icon: Users },
  { to: '/admin/reports', label: 'گزارش‌ها', icon: BarChart3 },
  { to: '/admin/diagnostics', label: 'عیب‌یابی', icon: Activity },
  { to: '/admin/settings', label: 'تنظیمات', icon: Settings },
]

export function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
}: {
  collapsed: boolean
  onToggle: () => void
  mobileOpen: boolean
}) {
  const navigate = useNavigate()
  const { data: messengers } = useAsync(() => api.getMessengers(), [])
  const bot = messengers?.find((m) => m.id === 'bale')?.bot
  const connected = bot?.state === 'connected'

  return (
    <aside
      className={cn('wom-sidebar', collapsed && 'wom-sidebar--collapsed', mobileOpen && 'wom-sidebar--open')}
      aria-label="منوی افزونه"
    >
      <div className="wom-sidebar__head">
        <span className="wom-brandmark" aria-hidden="true">
          <MessageSquare />
        </span>
        <div className="wom-sidebar__brand">
          <div className="wom-sidebar__name">پیام‌رسان سفارش</div>
          <div className="wom-sidebar__sub">Woo Order Messenger</div>
        </div>
        <button
          type="button"
          className="wom-sidebar__collapse"
          onClick={onToggle}
          aria-label={collapsed ? 'باز کردن منو' : 'جمع کردن منو'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronLeft aria-hidden="true" /> : <PanelRightClose aria-hidden="true" />}
        </button>
      </div>

      <nav className="wom-sidebar__nav" aria-label="بخش‌های افزونه">
        <div className="wom-sidebar__group">مدیریت</div>
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => cn('wom-navitem', isActive && 'wom-navitem--active')}
              title={collapsed ? item.label : undefined}
            >
              <Icon aria-hidden="true" />
              <span className="wom-navitem__label">{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      <div className="wom-sidebar__footer">
        <a
          className="wom-sidebar__footer-link"
          href="https://woocommerce.com/documentation/"
          target="_blank"
          rel="noreferrer"
          title={collapsed ? 'راهنما و مستندات' : undefined}
        >
          <BookOpen aria-hidden="true" />
          <span className="wom-sidebar__footer-text">راهنما و مستندات</span>
        </a>
        <button
          type="button"
          className="wom-sidebar__status"
          onClick={() => navigate('/admin/messengers')}
          aria-label={connected ? 'وضعیت اتصال: ربات متصل است' : 'وضعیت اتصال: قطع است'}
        >
          <span
            className="wom-sidebar__status-dot"
            style={connected ? undefined : { background: 'var(--wom-danger)', boxShadow: '0 0 0 3px rgba(220,38,38,.15)' }}
            aria-hidden="true"
          />
          <span className="wom-sidebar__footer-text">{connected ? 'ربات متصل است' : 'ربات متصل نیست'}</span>
          {!collapsed && <ChevronRight size={13} style={{ marginInlineStart: 'auto' }} aria-hidden="true" />}
        </button>
        <div className="wom-sidebar__version">
          <span className="wom-sidebar__footer-text">نسخه افزونه</span>
          <span className="wom-num">۱.۰.۰</span>
        </div>
      </div>
    </aside>
  )
}
