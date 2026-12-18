# Kiểm thử
## Nền tảng trên macOS Intel

- PostgreSQL 17 cổng 55438 đã nhận migration 20261218161000_initial qua prisma migrate deploy.
- Prisma Client 6.19.3 truy vấn được 26 bảng ứng dụng và xác nhận Inventory_stock_check có điều kiện stock >= 0.
- Playwright API vòng 1 trên bản sao backend đang phát triển, Next dev, PostgreSQL forge_qa riêng đã migrate và seed. tests/purchase.e2e.ts đạt 1/1 trong 8 giây. Đăng ký, đăng nhập, chặn khách tạo sản phẩm, admin tạo sản phẩm, 2 yêu cầu COD mua 1 sản phẩm, kiểm tra giá giả và FORGE10, gửi lại đơn, chặn nhảy trạng thái, hoàn kho khi hủy đều đạt.
- Agent 3D kiểm tra độc lập commit 53d34fe. Hai bài Vitest, TypeScript, build riêng và Playwright Chromium SwiftShader đạt. Đã kiểm tra GLB/GLTF, tùy biến, tách cụm, hotspot, toàn màn hình, bàn phím, giảm chuyển động, dừng ngoài màn hình và dự phòng khi WebGL lỗi. Chưa kiểm tra Safari, GPU điện thoại thật và trình đọc màn hình.
- Agent backend báo 11 bài Vitest đạt khi bật FORGE_DB_TEST=1 trên cổng 55439, typecheck và build riêng đạt. Hai tài khoản đã đăng nhập qua HTTP. Cơ sở dữ liệu bàn giao forge cổng 55438 có 37 sản phẩm, 8 grade, 9 series, 9 bài viết, 2 tài khoản và 0 đơn sau seed.

## Tích hợp

- npm run build chạy thành công trước và sau sửa giao diện, bao gồm kiểm tra TypeScript strict. Bản cuối có 20 route kể cả API và trang lỗi. Vitest chung đạt 7, bỏ qua 6 ca database theo cấu hình mặc định. Sáu ca này đã chạy trong bộ backend riêng.
- Playwright UI đạt 6/7 lần đầu chạy trình duyệt. Sửa locator Grade theo role và chạy lại ca tìm kiếm, đạt 7/7 cộng dồn. Đã kiểm tra trang chủ và danh mục ở 390, 834, 1440 px, tìm kiếm, lọc, lưu giỏ khi tải lại, COD kèm FORGE10, WebGL và dự phòng. Không thấy lỗi HTTP hoặc console ở các ca đạt. Đã sửa fixture Chromium trước khi chạy.
- Kiểm thử API vòng 2 trên production forge_qa đạt 1/1, bao gồm lưu và xóa yêu thích, tiến độ Hangar, kiểm tra giá lưu, phân quyền, cạnh tranh tồn kho, gửi lại đơn và hủy. Đã mở riêng các trang tài khoản, gợi ý, so sánh, bộ sưu tập, bài viết, sản phẩm và quản trị bằng Chromium. Vai trò khách chỉ thấy thông báo yêu cầu quyền tại /admin.
- Frontend báo 10 kiểm tra giao dịch và giao diện cùng 3 kiểm tra lớp phủ và WebGL đạt. Đã sửa khoảng cách dấu tiếng Việt và độ tương phản điều khiển 3D. Xem lại ảnh cuối ở cả ba độ rộng, không tràn ngang. DOMContentLoaded trang chủ trên localhost lần lượt khoảng 359, 162, 97 ms ở 390, 834, 1440 px trong cùng phiên, có dùng cache. Chưa đo tải đồng thời hoặc mạng di động thực.
- Impeccable CLI thiếu engine. QA dùng tiêu chí của skill để rà ảnh Chromium. Bộ lọc di động mở sẵn nên cần cuộn để xem kết quả. Chưa kiểm tra thủ công mọi tổ hợp CRUD và cấu hình sản phẩm. Các kết quả trên chỉ áp dụng cho dữ liệu mẫu.


## 2.0
Đã chụp baseline 69 ảnh Playwright. Xem AUDIT_REPORT.md. Chờ tích hợp để kiểm thử lại.

- PostgreSQL forge_qa sau migration b3ac13c bảo toàn 39 sản phẩm, 3 đơn và 4 tài khoản, có 39 SKU và 3 mốc trạng thái.
- Agent 3D báo 4/4 bài GLB và fixture SwiftShader qua cho 30b8217. Nhánh tích hợp chạy Vitest đạt 9, bỏ qua 6 ca DB mặc định. Lint riêng 3D phát hiện bốn lỗi React hooks chờ sửa. Chưa xác nhận Safari và GPU thật.

- UI đã tích hợp đến 12be7d3. Agent UI thử trên DB forge2_ui_qa với 44 ảnh trong /tmp/forge2-ui-integrated. Playwright chạy menu, lọc, Quick View, giỏ trượt, chi tiết, sản phẩm đã xem, FAQ và gợi ý tìm kiếm. Bước tìm kiếm mobile hết thời gian ở lượt tổng hợp và đạt khi chạy riêng. Đã kiểm tra biểu mẫu đánh giá với đơn đủ điều kiện và ba tình huống bị loại.
- Agent commerce báo 18 bài backend đạt ở cổng 55449. Lint chung vòng 1 phát hiện lỗi hook, fixture và import. Next typegen đã tạo lại kiểu route sau khi tách layout. Chờ bản tích hợp cuối để kiểm tra lần hai.
