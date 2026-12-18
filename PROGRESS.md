# GUNDAM FORGE — bàn giao cục bộ

1. Đã xác định contract, kiểu dữ liệu, ERD, route và thiết kế. Superpowers và Vercel Agent Skills vắng trong môi trường.
2. Đã tạo Next.js strict, Tailwind, Auth.js, PostgreSQL 17 cổng 55438. Migration 93eb2a8 đã áp dụng, Prisma 6.19.3 truy vấn được 26 bảng.
3. Backend 154cfc9, storefront 8b6a516, sửa giao diện d02dd3c và d055176 đã gộp vào chung. DB forge sau seed có 37 sản phẩm, 8 grade, 9 series, 9 bài viết, 2 tài khoản, 0 đơn.
4. Đã gộp Viewer 53d34fe, GLB Kurogane-07, ảnh dự phòng và docs/3D.md.
5. Đã tích hợp Hangar, so sánh, gợi ý, bài viết và chuyển động.
6. Ba worker và phiên QA dùng lại backend đều báo succeeded trong run_f86f031bbd22. Đã gộp test 75d3fa4 và 007b051. Build production và kiểm thử đạt theo docs/TEST_REPORT.md. Đã tắt máy chủ QA và chuyển sang database forge, localhost:3000 trả 37 sản phẩm cho khách.

Nếu cần khởi động lại, giữ npm run db trong một terminal và npm start -- --hostname localhost trong terminal khác sau khi build. Dùng DB forge_qa riêng cho bài kiểm thử ghi dữ liệu. Các giới hạn gồm ảnh minh họa, một ảnh mỗi sản phẩm mẫu, chuyển khoản demo, bộ lọc mobile dài và chưa kiểm tra Safari hoặc GPU điện thoại thật. Đã dùng hết hai vòng kiểm tra tích hợp.


## 2.0
Checkpoint checkpoint/forge-v1-78b48bc. Đã audit và xác nhận một đơn thực trong DB hiện tại. Đã tách layout (store) và thêm Leaflet, ExcelJS. Đợt 2 theo TASKS.md. Chờ 3 worker, sau đó Admin và QA. Không dùng dữ liệu forge cho kiểm thử ghi.
