# GUNDAM FORGE 2.0

Cửa hàng mô hình tiếng Việt dùng Next.js App Router, TypeScript, Prisma và PostgreSQL. Dữ liệu seed, giá VNĐ và tồn kho dùng để tham khảo. Chuyển khoản là chế độ minh họa, không thực hiện giao dịch ngân hàng.

## Nâng cấp từ 1.0

Sao lưu PostgreSQL, giữ nguyên .env và dừng Next.js. Cần quyền tạo extension pg_trgm. Khi PostgreSQL chạy, dùng các lệnh sau trong thư mục dự án. Không chạy lại seed trên cơ sở dữ liệu đang dùng.

```sh
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
npm start -- --hostname localhost
```

- [Cửa hàng](http://localhost:3000) và [đăng nhập quản trị](http://localhost:3000/admin/login).
- [Báo cáo](http://localhost:3000/admin/reports) có CSV, Excel và in PDF. Xem [cách tính](docs/ANALYTICS.md).
- [Flash sale](http://localhost:3000/admin/promotions?tab=flash) dùng giờ Việt Nam. [Kho](http://localhost:3000/admin/inventory) ghi nhận chênh lệch nhập xuất.
- [Hợp đồng 2.0](docs/COMMERCE_V2.md) mô tả đặt hàng, bản đồ, điểm, trả hàng và ảnh đánh giá. Để trống FORGE_GEOCODE_URL khi chưa có nhà cung cấp HTTPS tương thích Nominatim được phép sử dụng. Vẫn có thể nhập tay hoặc chọn ghim.
- Xem [kiểm toán](docs/AUDIT_REPORT.md) và [nguồn tài sản](docs/ASSET_LICENSES.md).

## Cài trên macOS

Dùng Node.js 22 LTS hoặc mới hơn và npm. Môi trường phát triển ban đầu là macOS Intel với Node 26. Từ thư mục chứa package.json, chạy một lần trên bản sao mới

```sh
npm ci
node scripts/setup.mjs
```

Script tạo .env với mật khẩu ngẫu nhiên và quyền đọc ghi cho chủ tệp. Nếu đã có .env, giữ lại tệp đó. Xem .env.example để biết tên các biến. AUTH_URL mặc định dùng http://localhost:3000.

## PostgreSQL

Trong terminal thứ nhất, giữ tiến trình sau chạy trong suốt phiên làm việc

```sh
npm run db
```

PostgreSQL 17 lưu dữ liệu trong .pgdata, lắng nghe 127.0.0.1 cổng 55438. Chờ dòng “PostgreSQL forge sẵn sàng”. Nhấn Ctrl+C để dừng sau khi đã tắt ứng dụng. Giữ mật khẩu DATABASE_URL đồng bộ với mật khẩu lúc khởi tạo cụm.

Nếu dùng PostgreSQL riêng, tạo database forge và cấp quyền sở hữu cho tài khoản của ứng dụng. Đặt DATABASE_URL theo mẫu postgresql://USER:PASSWORD@HOST:PORT/forge với ký tự đặc biệt được mã hóa URL. Bỏ qua npm run db khi dùng máy chủ riêng.

## Khởi tạo và chạy

Trong terminal thứ hai, dùng database phát triển riêng cho dữ liệu mẫu

```sh
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run dev
```

Truy cập http://localhost:3000/tai-khoan. Tài khoản quản trị admin@forge.test dùng mật khẩu DEMO_ADMIN_PASSWORD trong .env. Tài khoản khách hàng customer@forge.test dùng DEMO_CUSTOMER_PASSWORD. Hai giá trị được tạo riêng khi cài đặt. Chỉ dùng tài khoản demo trong môi trường phát triển. Đăng nhập quản trị riêng tại /admin/login.

Seed gồm 30 mô hình và 7 phụ kiện. Dùng FORGE10 giảm 10% giá hàng. Phí tiêu chuẩn 30.000 ₫, miễn phí từ 1.500.000 ₫ trước giảm giá. Giao nhanh 60.000 ₫. Thời gian và phí đều mô phỏng. Cấu hình FORGE_PICKUP_ADDRESS để bật tự nhận miễn phí. COD ghi nhận đã thanh toán khi quản trị viên chuyển đơn sang Hoàn thành. Ảnh minh họa có thể khác sản phẩm thực tế.

Trong trang quản trị, dùng đường dẫn ảnh cục bộ như /images/01.webp. Để thêm góc chụp cho sản phẩm mẫu, đặt tệp như public/images/01-side.webp trước khi seed lại. Mẫu 3D Kurogane-07 là thiết kế Mecha nguyên bản dùng để minh họa. Xem [cách thay mô hình và gắn điểm tương tác](docs/3D.md).

## Kiểm tra

Dừng dev server trước khi build. Giữ PostgreSQL chạy.

```sh
npm run typecheck
npm test
npm run build
npm start
```

Để chạy bài kiểm thử mua hàng, khởi động ứng dụng với database PostgreSQL thử nghiệm đã migrate và seed, sau đó chạy `npx playwright test tests/purchase.e2e.ts`. Bài kiểm thử tạo tài khoản, sản phẩm và đơn hàng. Các bài Vitest truy cập PostgreSQL yêu cầu database forge riêng trên 127.0.0.1 cổng 55439, đã migrate và seed. Đặt DATABASE_URL trỏ vào database đó khi chạy `FORGE_DB_TEST=1 npm test`.

## Tài liệu

Bản cục bộ có danh mục, giỏ hàng, đặt COD, tài khoản, Hangar, so sánh, gợi ý, hướng dẫn, tin tức, Viewer và quản trị. Ảnh và GLB được quản lý bằng đường dẫn tệp cục bộ. Mỗi sản phẩm mẫu hiện có một ảnh. Chuyển khoản chỉ ghi đơn chờ thanh toán. Xem phạm vi đã kiểm tra trong báo cáo.

Để kiểm tra giao diện trên database thử nghiệm, cài trình duyệt bằng `npx playwright install chromium --only-shell` rồi chạy `npx playwright test tests/ui.e2e.ts` khi ứng dụng thử nghiệm đang chạy tại localhost:3100.

- [Kiến trúc và route](docs/ARCHITECTURE.md)
- [Sơ đồ dữ liệu](docs/DATABASE.md)
- [API](docs/API_CONTRACT.md)
- [Thiết kế](docs/DESIGN_SYSTEM.md)
- [Kết quả kiểm thử](docs/TEST_REPORT.md)
- [Tiến độ và phần còn lại](PROGRESS.md)

