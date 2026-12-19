# Kiến trúc
```mermaid
flowchart LR
Browser --> RSC[Next App Router]
Browser --> Auth[Auth.js]
Browser --> API[POST /api/forge]
RSC --> Snapshot
API --> Zod --> Services --> Prisma
Auth --> Prisma
Snapshot --> Prisma
Prisma --> PostgreSQL
Browser --> Viewer[R3F tải theo yêu cầu]
```
MVP ưu tiên tìm kiếm → giỏ → báo giá → COD → quản trị kho. Tiếp theo là 3D, bộ sưu tập, so sánh và gợi ý.
Routes /, /san-pham, /san-pham/[id], /gio-hang, /thanh-toan, /tai-khoan, /yeu-thich, /bo-suu-tap, /3d, /huong-dan, /tin-tuc, /so-sanh, /hangar, /goi-y, /admin.

## Tích hợp 2.0

```mermaid
flowchart LR
  Store["(store)"] --> Snapshot[Server snapshot]
  Store --> API["forge / search / reviews"]
  Store --> Viewer["Viewer GLB tải theo yêu cầu"]
  Store --> Map[Leaflet]
  Admin["admin/(protected)"] --> Auth[Auth.js ADMIN]
  Auth --> AdminServices["resources / mutations / reports"]
  Snapshot --> DB[(Prisma PostgreSQL)]
  API --> DB
  AdminServices --> DB
```

/admin/login nằm ngoài nhóm protected. Các trang server tự kiểm quyền trước khi truy vấn. Export CSV/XLSX thực thi phía máy chủ. Các thao tác kho và trạng thái dùng giao dịch. Các dịch vụ giao hàng và thanh toán xem COMMERCE_V2.md.
