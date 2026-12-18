# Kiểm thử
## Nền tảng trên macOS Intel

- PostgreSQL 17 cổng 55438 đã nhận migration 20261218161000_initial qua prisma migrate deploy.
- Prisma Client 6.19.3 truy vấn được 26 bảng ứng dụng và xác nhận Inventory_stock_check có điều kiện stock >= 0.
- Playwright API vòng 1 trên bản sao backend đang phát triển, Next dev, PostgreSQL forge_qa riêng đã migrate và seed. tests/purchase.e2e.ts đạt 1/1 trong 8 giây. Đăng ký, đăng nhập, chặn khách tạo sản phẩm, admin tạo sản phẩm, 2 yêu cầu COD mua 1 sản phẩm, kiểm tra giá giả và FORGE10, gửi lại đơn, chặn nhảy trạng thái, hoàn kho khi hủy đều đạt.
- UI, WebGL và production build đang chờ bản tích hợp.
