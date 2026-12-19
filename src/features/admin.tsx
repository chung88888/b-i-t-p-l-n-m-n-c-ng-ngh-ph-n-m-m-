import Link from 'next/link'
import { adminTitle, type Section } from '@/components/admin/navigation'
import { ResourceTable } from '@/components/admin/resource-table'
import { ThemeSwitch } from '@/components/admin/shell'
import { catalogOptions, getResource, listQuery, pageSize } from '@/services/admin-portal/resources'
import styles from '@/components/admin/portal.module.css'

const descriptions: Record<Section, string> = {
  products: 'Quản lý SKU, giá bán, giá vốn và thông tin sản phẩm.',
  categories: 'Sắp xếp danh mục trong cửa hàng.',
  brands: 'Quản lý thương hiệu và xem số sản phẩm theo thương hiệu.',
  inventory: 'Theo dõi tồn thực tế, ngưỡng cảnh báo và lịch sử nhập xuất.',
  orders: 'Xử lý đơn, theo dõi thanh toán và duyệt yêu cầu trả hàng.',
  customers: 'Tra cứu tài khoản, lượt mua và điểm thành viên.',
  promotions: 'Quản lý mã giảm giá và ưu đãi theo thời gian.',
  reviews: 'Kiểm duyệt nội dung khách hàng gửi.',
  models: 'Gắn tệp GLB với sản phẩm.',
  articles: 'Biên tập bài hướng dẫn và tin tức.',
  banners: 'Quản lý hình ảnh và liên kết của cửa hàng.',
  'audit-logs': 'Tra cứu người thực hiện, thời điểm và đối tượng thay đổi.',
}

export function AdminHeading({ title, description }: { title: string; description: string }) {
  return <header className={styles.pageHeading}><h1>{title}</h1><p>{description}</p></header>
}

export async function Admin({ section, query }: {
  section: Section | 'flash-sales'; query: Record<string, string | string[] | undefined>
}) {
  const parsed = listQuery.safeParse(query)
  const params = parsed.success ? parsed.data : listQuery.parse({})
  const [resource, options] = await Promise.all([
    getResource(section, params), section === 'products' ? catalogOptions() : undefined,
  ])
  const promotions = section === 'promotions' || section === 'flash-sales'
  return <div className={styles.stack}>
    <AdminHeading title={adminTitle(promotions ? '/admin/promotions' : `/admin/${section}`)}
      description={descriptions[promotions ? 'promotions' : section]} />
    {promotions && <nav aria-label="Loại khuyến mãi" className={styles.tabs}>
      <Link href="/admin/promotions" aria-current={section === 'promotions' ? 'page' : undefined}>Mã giảm giá</Link>
      <Link href="/admin/promotions?tab=flash" aria-current={section === 'flash-sales' ? 'page' : undefined}>Flash sale</Link>
    </nav>}
    {!parsed.success && <p className={styles.error} role="alert">Bộ lọc không hợp lệ. Đang hiển thị danh sách mặc định.</p>}
    <ResourceTable key={`${section}:${params.q}:${params.filter}:${params.page}`} section={section} resource={resource} {...params} pageSize={pageSize} options={options} />
  </div>
}

export function AdminSettings({ user }: { user: { name: string; email: string } }) {
  return <div className={styles.stack}>
    <AdminHeading title="Cài đặt" description="Thông tin phiên và tùy chọn giao diện quản trị." />
    <section className={`${styles.card} ${styles.settings}`}><h2>Tài khoản</h2>
      <dl><dt>Người dùng</dt><dd>{user.name}</dd><dt>Email</dt><dd>{user.email}</dd><dt>Quyền</dt><dd>Quản trị viên</dd></dl>
    </section>
    <section className={`${styles.card} ${styles.settings}`}><h2>Giao diện</h2><ThemeSwitch />
      <p>Lựa chọn được lưu trên trình duyệt này.</p>
    </section>
  </div>
}
