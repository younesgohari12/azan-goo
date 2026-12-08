import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { ThemeToggle } from './ThemeToggle'
import type { AdminTheme } from './useAdminTheme'

export function PageHeader({
  title,
  description,
  actions,
  status,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  status?: ReactNode
}) {
  return (
    <header className="wom-pagehead">
      <div>
        <h1>{title}</h1>
        {description && <div className="wom-pagehead__desc">{description}</div>}
      </div>
      <div className="wom-pagehead__actions">
        {status}
        {actions}
      </div>
    </header>
  )
}

export function ConnectionPill({
  state = 'connected',
  children,
}: {
  state?: 'connected' | 'warning' | 'disconnected'
  children: ReactNode
}) {
  return (
    <span className="wom-connpill">
      <span
        className={`wom-connpill__dot${state === 'warning' ? ' wom-connpill__dot--warning' : ''}${
          state === 'disconnected' ? ' wom-connpill__dot--danger' : ''
        }`}
        aria-hidden="true"
      />
      {children}
    </span>
  )
}

export function WpBar({
  onMenu,
  theme,
  onToggleTheme,
}: {
  onMenu: () => void
  theme: AdminTheme
  onToggleTheme: () => void
}) {
  return (
    <div className="wom-wpbar" role="banner">
      <button type="button" className="wom-wpbar__link wom-wpbar__menu" onClick={onMenu} aria-label="نمایش منوی افزونه">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        <span>منو</span>
      </button>
      <span className="wom-wpbar__brand">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 1.6c1.3 0 2.5.3 3.6.9l-2 5.6-1.5-4.4a6 6 0 0 0-.1-2.1Zm-5.9 3a8.4 8.4 0 0 1 4-2.6 10 10 0 0 0-.4 2.2L6.5 16.4A8.4 8.4 0 0 1 6.1 6.6Zm1.2 11.6 2.9-8.2 1.2 3.5-2 5.5a8.4 8.4 0 0 1-2.1-.8Zm5.9 1.8c-.5 0-1-.1-1.5-.2l2-5.7 1.1 3.1c.1.3.2.6.2.9l.1.4a8.5 8.5 0 0 1-1.9 1.5Zm3.3-1.7c.1-.4.1-.9 0-1.4l-1-3.2 2-5.6a8.4 8.4 0 0 1-1 10.2Z" />
        </svg>
        <span>وردپرس</span>
      </span>
      <span className="wom-wpbar__site">
        <span>فروشگاه نمونه</span>
      </span>
      <span className="wom-wpbar__sep" aria-hidden="true" />
      <NavLink to="/admin/overview" className={({ isActive }) => `wom-wpbar__link${isActive ? ' wom-wpbar__link--active' : ''}`}>
        <span>پنل افزونه</span>
      </NavLink>
      <NavLink to="/setup" className={({ isActive }) => `wom-wpbar__link${isActive ? ' wom-wpbar__link--active' : ''}`}>
        <span>ویزارد راه‌اندازی</span>
      </NavLink>
      <NavLink to="/shop" className={({ isActive }) => `wom-wpbar__link${isActive ? ' wom-wpbar__link--active' : ''}`}>
        <span>رابط مشتری</span>
      </NavLink>
      <span className="wom-wpbar__spacer" />
      <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      <span className="wom-wpbar__user">
        <span className="wom-wpbar__avatar" aria-hidden="true">
          م
        </span>
        <span>مریم رضایی</span>
      </span>
    </div>
  )
}

export function WpRail() {
  const items = [
    { label: 'پیشخوان', icon: 'grid' },
    { label: 'نوشته‌ها', icon: 'post' },
    { label: 'رسانه', icon: 'media' },
    { label: 'برگه‌ها', icon: 'page' },
    { label: 'دیدگاه‌ها', icon: 'comment' },
    { label: 'ووکامرس', icon: 'cart' },
    { label: 'نمایش', icon: 'brush' },
    { label: 'افزونه‌ها', icon: 'plug' },
    { label: 'کاربران', icon: 'user' },
    { label: 'ابزارها', icon: 'tools' },
  ]
  const paths: Record<string, string> = {
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    post: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
    media: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5',
    page: 'M6 3h9l3 3v15H6zM9 11h6M9 15h6',
    comment: 'M4 4h16v12H9l-5 4z',
    cart: 'M4 5h2l2 9h9l2-6H7M9 19a1 1 0 1 0 0-.01M17 19a1 1 0 1 0 0-.01',
    brush: 'M4 20c3 0 4-2 4-4l-2-2c-2 0-4 1-4 4 0 1 1 2 2 2zM9 14l7-9 3 3-9 7z',
    plug: 'M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0',
    tools: 'M14 6l4 4M4 20l7-7M13 3l8 8-3 3-8-8zM3 21l3-1-2-2z',
  }
  return (
    <nav className="wom-rail" aria-label="منوی اصلی وردپرس (نمایشی)">
      {items.map((item, index) => (
        <span
          key={item.label}
          className={`wom-rail__item${index === 0 ? '' : ''}`}
          role="img"
          aria-label={item.label}
          title={item.label}
          style={{ position: 'relative' }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={paths[item.icon]} />
          </svg>
        </span>
      ))}
    </nav>
  )
}
