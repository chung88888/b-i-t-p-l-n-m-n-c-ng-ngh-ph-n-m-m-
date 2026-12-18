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

