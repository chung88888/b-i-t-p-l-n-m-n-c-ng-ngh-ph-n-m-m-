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

Commit chung 57f0eca. Orca run_f86f031bbd22 xác nhận gpt-6.2-sol medium cho forge2-ui ctx_de7b94de68bf, forge2-model ctx_0e0da35f2df4 và forge2-commerce ctx_9c21e78f5f96. Agent 3 sở hữu migration, cần kiểm tra SQL và áp dụng thử lên forge_qa trước forge. Sau khi có commit schema và một slot trống, chạy forge2-admin từ nhánh chung đã tích hợp schema. Sau khi tích hợp đủ mới chạy forge2-qa. Spec từng agent trong TASKS.md và /private/tmp/forge2-*.md. Ảnh baseline ở /private/tmp/forge2-before.

Tích hợp 2.0 — đã gộp b3ac13c và f8987f6. Chạy node scripts/qa.mjs npx prisma migrate deploy thành công chỉ trên forge_qa. Trước và sau có 39 sản phẩm, 3 đơn, 4 tài khoản. Đã xác nhận 39 SKU và 3 OrderEvent. DB forge chính vẫn ở 1.0, chưa áp dụng migration. Dùng node scripts/qa.mjs npm start -- --hostname localhost --port 3100 với AUTH_URL tương ứng cho QA. Không triển khai lên forge trước khi xác nhận migration cuối cùng. Đã cài ESLint và kiểm tra script QA. Đợi slot để chạy admin, base-branch chung.

Đã gộp 30b8217 (3D), Agent Admin ctx_0e7890356980 chạy từ 338846a. Đang có đủ 3 worker UI, commerce, admin. Khi trống một slot, gửi follow-up cho ctx_0e0da35f2df4 trong forge2-model để sửa 4 lỗi ESLint trong src/components/three/Scene.tsx:61 và Viewer.tsx:71,159 (immutability, set-state-in-effect, refs). Chỉ merge commit cấu hình 617d4ea vào worktree nếu cần để dùng ESLint. Kiểm thử vòng 2 khi tích hợp. Sau đó chạy độc lập Agent 5 bằng spec /private/tmp/forge2-qa.md, base chung với model gpt-6.2-sol medium. Chưa nghiệm thu.

Tích hợp đợt 3 — đã gộp commerce af14ba8, UI 2106185 và 7b2e248. Đã gửi lỗi lint cho UI và commerce. Typecheck lần đầu vướng .next/types cũ sau chuyển route, đã lưu bản cũ trong /private/tmp và chạy next typegen. Chờ Admin, sửa lint 3D khi còn slot, sau đó build và QA. Spec QA đã bổ sung cập nhật các ca UI cũ. DB chính vẫn chưa migrate.

Sau gián đoạn hạn mức, Orca tự tiếp tục UI, commerce và admin trên gpt-6.2-sol medium. Đã gộp 12be7d3 và hoàn tất UI. Agent 3D nhận follow-up ctx_37df8c6d77ff xử lý lint. Admin và commerce đang làm tiếp. Cấu hình Playwright mặc định localhost:3100, chạy node scripts/qa.mjs npm start -- --hostname localhost sau build cho DB forge_qa. Giữ máy chủ 1.0 trên cổng 3000 cho đến khi sẵn sàng thay thế. Cần QA độc lập và deploy migration lên forge sau khi xác minh.

## Forge 2.0 · 19/12/2026
Đã tích hợp UI 12be7d3, Viewer 999e9c8, Commerce 0d8c4b6, Admin ee53afb. Sau khi ba worker hết hạn mức, điều phối viên thu hồi thay đổi dở dang vào chung, triển khai trang quản trị, báo cáo, xuất tệp, flash sale, combo và ảnh đánh giá. DB forge_qa có đủ 3 migration. Vitest đạt 26/26 sau sửa validation, bản dựng production đạt. Chromium đạt 8 ca UI, 1 ca portal, 1 ca mua đồng thời (chuyển test SKU sang API quản trị). Đang kiểm tra lần cuối nhãn sáng, bảo vệ kho và lọc Flash sale trước khi triển khai DB chính. QA do điều phối viên thực hiện, chưa có Agent 5 độc lập.

### Bản chạy cục bộ 2.0

Lượt cuối đã qua lint, typecheck, production build và 2/2 ca portal gồm combo, bảo vệ kho và màu nhãn. Tổng cộng 11 ca Playwright khác nhau đạt qua các lượt. Xem docs/TEST_REPORT.md và docs/qa-2.0. Đã tạo forge_backup_v1_20261219 và chạy migrate deploy trên forge, đối chiếu dữ liệu khớp. Bản production cổng 3000 đã kiểm tra trang chủ, danh mục, chi tiết và đăng nhập admin. Không cần seed. Lưu ý thiếu Agent 5 độc lập, thiết bị thật và geocoding HTTPS, xem giới hạn trong báo cáo. Chỉ tiếp tục từ phần chưa xác minh, không ghi đè bằng worktree cũ.
