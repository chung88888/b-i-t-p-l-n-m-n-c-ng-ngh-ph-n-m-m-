import {
  Activity, Archive, BadgePercent, Boxes, ClipboardList, FileChartColumn, FileText, Gauge,
  Image, Layers, Package, Settings, Shapes, ShoppingBag, Star, Tags, Users,
} from 'lucide-react'

export const adminGroups = [
  { label: 'Không gian điều hành', entries: [
    { href: '/admin', label: 'Tổng quan', icon: Gauge },
    { href: '/admin/analytics', label: 'Phân tích', icon: Activity },
    { href: '/admin/reports', label: 'Báo cáo', icon: FileChartColumn },
  ] },
  { label: 'Hàng hóa', entries: [
    { href: '/admin/products', label: 'Sản phẩm', icon: Package },
    { href: '/admin/categories', label: 'Danh mục', icon: Layers },
    { href: '/admin/brands', label: 'Thương hiệu', icon: Tags },
    { href: '/admin/inventory', label: 'Tồn kho', icon: Archive },
    { href: '/admin/models', label: 'Mô hình 3D', icon: Shapes },
  ] },
  { label: 'Bán hàng', entries: [
    { href: '/admin/orders', label: 'Đơn hàng', icon: ShoppingBag },
    { href: '/admin/customers', label: 'Khách hàng', icon: Users },
    { href: '/admin/promotions', label: 'Khuyến mãi', icon: BadgePercent },
    { href: '/admin/reviews', label: 'Đánh giá', icon: Star },
  ] },
  { label: 'Nội dung & hệ thống', entries: [
    { href: '/admin/articles', label: 'Bài viết', icon: FileText },
    { href: '/admin/banners', label: 'Banner', icon: Image },
    { href: '/admin/audit-logs', label: 'Nhật ký', icon: ClipboardList },
    { href: '/admin/settings', label: 'Cài đặt', icon: Settings },
  ] },
]
export const sections = [
  'products', 'categories', 'brands', 'inventory', 'orders', 'customers', 'promotions',
  'reviews', 'models', 'articles', 'banners', 'audit-logs',
] as const
export type Section = typeof sections[number]
export const adminTitle = (href: string) =>
  adminGroups.flatMap(group => group.entries).find(entry => entry.href === href)?.label ?? 'Quản trị'
export const BrandIcon = Boxes
