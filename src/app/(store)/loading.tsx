export default function Loading() {
  return <div className="page-shell loading-page" role="status">
    <span className="sr-only">Đang tải nội dung Gundam Forge</span>
    <div className="skeleton-heading" aria-hidden="true" />
    <div className="product-grid" aria-hidden="true">{Array.from({ length: 4 }, (_, index) => <div className="skeleton-card" key={index}><div /><span /><span /></div>)}</div>
  </div>
}
