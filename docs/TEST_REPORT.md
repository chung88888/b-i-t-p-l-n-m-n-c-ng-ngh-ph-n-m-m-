# Kiểm thử
## Nền tảng trên macOS Intel

- PostgreSQL 17 cổng 55438 đã nhận migration 20261218161000_initial qua prisma migrate deploy.
- Prisma Client 6.19.3 truy vấn được 26 bảng ứng dụng và xác nhận Inventory_stock_check có điều kiện stock >= 0.
- TypeScript đã kiểm tra tệp Playwright trước khi tích hợp ứng dụng. Kiểm thử cạnh tranh tồn kho, UI, WebGL và production build đang chờ bản tích hợp.
