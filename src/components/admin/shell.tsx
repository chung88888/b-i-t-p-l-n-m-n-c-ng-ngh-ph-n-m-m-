'use client'

import { Bell, ChevronRight, LogOut, Menu, Moon, PanelLeftClose, Sun } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { adminGroups, adminTitle, BrandIcon } from './navigation'
import styles from './portal.module.css'

const themeKey = 'forge-admin-theme'
const themeEvent = 'forge-admin-theme-change'
function subscribeTheme(listener: () => void) {
  window.addEventListener('storage', listener)
  window.addEventListener(themeEvent, listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener(themeEvent, listener)
  }
}
function readTheme() {
  try { return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light' }
  catch { return 'light' }
}
function useTheme() {
  return useSyncExternalStore(subscribeTheme, readTheme, () => 'light')
}
function changeTheme(theme: string) {
  try { localStorage.setItem(themeKey, theme) } catch { return }
  window.dispatchEvent(new Event(themeEvent))
}
export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const theme = useTheme()
  const dark = theme === 'dark'
  return compact ? <button className={styles.iconButton} type="button" aria-label={dark ? 'Bật giao diện sáng' : 'Bật giao diện tối'}
    onClick={() => changeTheme(dark ? 'light' : 'dark')}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button> :
    <label className={styles.field}>Giao diện<select value={theme} onChange={event => changeTheme(event.target.value)}>
      <option value="light">Sáng</option><option value="dark">Tối</option>
    </select></label>
}
type Notification = { label: string; count: number; href: string }
export function AdminShell({ name, notifications, children }: {
  name: string; notifications: Notification[]; children: ReactNode
}) {
  const pathname = usePathname()
  const [navigation, showNavigation] = useState(false)
  const [alerts, showAlerts] = useState(false)
  const theme = useTheme()
  const count = notifications.reduce((sum, item) => sum + item.count, 0)
  const initials = name.trim().split(/\s+/).slice(-2).map(word => word[0]).join('').toUpperCase()
  return <div className={styles.portal} data-theme={theme}>
    <a className={styles.skip} href="#admin-content">Đến nội dung</a>
    <aside className={styles.sidebar} data-open={navigation}>
      <div className={styles.sidebarTop}>
        <Link href="/admin" className={styles.brand} onClick={() => showNavigation(false)}>
          <span className={styles.brandIcon}><BrandIcon size={21} strokeWidth={2.3} /></span>
          <span>GUNDAM FORGE<small>QUẢN TRỊ CỬA HÀNG</small></span>
        </Link>
        <button type="button" className={styles.mobileClose} aria-label="Đóng menu" onClick={() => showNavigation(false)}><PanelLeftClose size={20} /></button>
      </div>
      <nav aria-label="Điều hướng quản trị" className={styles.navigation}>
        {adminGroups.map(group => <div className={styles.navGroup} key={group.label}>
          <div className={styles.navLabel}>{group.label}</div>
          {group.entries.map(({ href, label, icon: Icon }) => <Link key={href} href={href}
            aria-current={pathname === href ? 'page' : undefined} onClick={() => { showNavigation(false); showAlerts(false) }}>
            <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
          </Link>)}
        </div>)}
      </nav>
      <div className={styles.sidebarFoot}>
        <div className={styles.avatar}>{initials}</div><div><strong>{name}</strong><span>Quản trị viên</span></div>
        <button type="button" className={styles.sideSignOut} aria-label="Đăng xuất"
          onClick={() => void signOut({ redirectTo: '/admin/login' })}><LogOut size={17} /></button>
      </div>
    </aside>
    <div className={styles.workspace}>
      <header className={styles.header}>
        <button type="button" className={styles.mobileMenu} aria-label="Mở menu" aria-expanded={navigation} onClick={() => showNavigation(!navigation)}><Menu size={22} /></button>
        <nav className={styles.breadcrumb} aria-label="Đường dẫn">
          <Link href="/admin">Quản trị</Link><ChevronRight size={14} /><span aria-current="page">{adminTitle(pathname)}</span>
        </nav>
        <div className={styles.headerActions}>
          <ThemeSwitch compact />
          <div className={styles.notification} onKeyDown={event => { if (event.key === 'Escape') showAlerts(false) }}>
            <button type="button" className={styles.iconButton} aria-expanded={alerts} aria-controls="admin-alerts"
              aria-label={`Thông báo, ${count} mục cần chú ý`} onClick={() => showAlerts(!alerts)}>
              <Bell size={19} />{count > 0 && <span className={styles.dot} />}
            </button>
            {alerts && <div className={styles.alertMenu} id="admin-alerts">
              <strong>Thông báo</strong>
              {notifications.map(item => <Link href={item.href} key={item.label} onClick={() => showAlerts(false)}>
                <span>{item.label}</span><b>{item.count}</b>
              </Link>)}
            </div>}
          </div>
        </div>
      </header>
      <main id="admin-content" className={styles.content}>{children}</main>
    </div>
  </div>
}
