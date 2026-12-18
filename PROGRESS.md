# GUNDAM FORGE
1. Đã xác định kiến trúc, ERD, thiết kế cơ bản, route và contract. Superpowers và Vercel skills không có trong danh mục.
2. Đã cài nền Next strict, Tailwind, tạo .env và khởi động PostgreSQL 17 tại 127.0.0.1 cổng 55438. Nếu dừng, chạy npm run db. Đã merge 93eb2a8, generate Prisma Client 6.19.3, migrate deploy thành công, xác nhận 26 bảng và CHECK tồn kho. Chờ seed và API.
3–5. Commit nền 593a17e. Orca run_f86f031bbd22 đã xác nhận ready cho forge-store ctx_cb2d2359b00b, forge-backend ctx_2cac6b1f8ca5 và forge-viewer ctx_23ffcaec3450. Chờ worker_done, tích hợp commit backend → storefront → viewer theo TASKS.md.
6. Đã xác nhận cả ba nhánh dùng commit nền, đã cài Chromium Headless Shell cho Playwright, viết README cài đặt ban đầu. Chờ worker_done. Sau tích hợp chạy generate, migrate deploy, seed, typecheck, Vitest và build. Dùng lại forge-viewer cho QA độc lập trên bản tích hợp. Cập nhật README và báo cáo theo kết quả thật.

Đã chạy đạt kiểm thử bfd3723 vòng 1 trên bản sao API và DB forge_qa riêng. Máy chủ API tạm đã dừng. Khi tích hợp xong, dùng node .env.qa.cjs npm run build và node .env.qa.cjs npm start để kiểm thử bản production với forge_qa đã seed. DB forge chính chờ npm run seed sau khi merge. Kiểm tra liên kết node_modules không được đưa vào commit của store và viewer.
