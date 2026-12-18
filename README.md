# GUNDAM FORGE

Cửa hàng mô hình tiếng Việt dùng Next.js App Router, TypeScript, Prisma và PostgreSQL. Dữ liệu seed, giá VNĐ và tồn kho dùng để tham khảo. Chuyển khoản là chế độ minh họa, không thực hiện giao dịch ngân hàng.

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

Truy cập http://localhost:3000. Tài khoản quản trị admin@forge.test dùng mật khẩu DEMO_ADMIN_PASSWORD trong .env. Tài khoản khách hàng customer@forge.test dùng DEMO_CUSTOMER_PASSWORD. Hai giá trị được tạo riêng khi cài đặt. Chỉ dùng tài khoản demo trong môi trường phát triển.

## Kiểm tra

Dừng dev server trước khi build. Giữ PostgreSQL chạy.

```sh
npm run typecheck
npm test
npm run build
npm start
```

## Tài liệu

- [Kiến trúc và route](docs/ARCHITECTURE.md)
- [Sơ đồ dữ liệu](docs/DATABASE.md)
- [API](docs/API_CONTRACT.md)
- [Thiết kế](docs/DESIGN_SYSTEM.md)
- [Kết quả kiểm thử](docs/TEST_REPORT.md)
- [Tiến độ và phần còn lại](PROGRESS.md)

