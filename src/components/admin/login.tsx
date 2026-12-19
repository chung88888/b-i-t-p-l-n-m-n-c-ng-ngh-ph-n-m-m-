'use client'

import { ArrowRight, Boxes, LockKeyhole } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { useState, type FormEvent } from 'react'
import styles from './portal.module.css'

export function AdminLogin({ forbidden }: { forbidden: boolean }) {
  const router=useRouter()
  const [error, setError] = useState(forbidden ? 'Phiên hiện tại không có quyền quản trị.' : '')
  const [pending, setPending] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      const result = await signIn('credentials', {
        email: data.get('email'), password: data.get('password'), redirect: false, redirectTo: '/admin',
      })
      if (result?.error || !result?.ok) setError('Email hoặc mật khẩu không hợp lệ.')
      else router.replace('/admin')
    } catch {
      setError('Không thể kết nối. Vui lòng thử lại.')
    } finally {
      setPending(false)
    }
  }
  return <main className={`${styles.portal} ${styles.login}`}>
    <div className={styles.loginFrame}>
      <section className={styles.loginBrand} aria-label="Gundam Forge">
        <div className={styles.brand}><span className={styles.brandIcon}><Boxes size={21} /></span> GUNDAM FORGE</div>
        <div><LockKeyhole size={28} /><p>Trung tâm<br />điều hành</p></div>
      </section>
      <section className={styles.loginForm}>
        <h1>Đăng nhập quản trị</h1>
        <p>Sử dụng tài khoản quản trị cửa hàng.</p>
        <form onSubmit={submit} className={styles.stack}>
          <label className={styles.field}>Email<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>
          <label className={styles.field}>Mật khẩu<input name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.primary} type="submit" disabled={pending}>{pending ? 'Đang đăng nhập…' : 'Đăng nhập'}<ArrowRight size={17} /></button>
        </form>
      </section>
    </div>
  </main>
}
