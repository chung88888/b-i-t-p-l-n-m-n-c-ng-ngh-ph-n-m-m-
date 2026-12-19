# Kiểm thử 2.0 · 19/12/2026

Điều phối viên trực tiếp chạy trên macOS Intel, Chromium Playwright, PostgreSQL forge_qa cổng 55438 và Next production localhost:3100. Worker độc lập chưa chạy vì hết hạn mức. Kết quả tổng hợp qua tối đa hai lượt theo module, không phải một lượt duy nhất trên commit cuối.

| Phạm vi | Bằng chứng |
| --- | --- |
| Vitest | 25/26 ban đầu. Đã lọc dữ liệu sản phẩm qua Zod để loại quan hệ flashSale ngoài schema. Lượt hai 26/26 với FORGE_DB_TEST=1 trên forge_qa, gồm tìm kiếm, giao dịch, đổi trả, ảnh, giới hạn tốc độ, phân tích và GLB. |
| tests/ui.e2e.ts | 8/8 trên bản tích hợp đầu. Trang chủ, danh mục, autocomplete, bộ lọc, giỏ khách, reload, bản đồ Leaflet đặt ghim, phí tiêu chuẩn, FORGE10, COD 268.500 ₫, trả tọa độ, năm chế độ 3D và fallback. Không có lỗi console hoặc HTTP cùng nguồn trong fixture. |
| tests/purchase.e2e.ts | Lần đầu dùng API cũ không lưu SKU tự chọn. Chuyển bước tạo sản phẩm sang /api/admin/mutations. Lần hai đạt 1/1, hai yêu cầu tranh mua một sản phẩm, retry, phân quyền và hủy hoàn kho. |
| tests/portal.e2e.ts | Ca portal đạt lượt đầu. Sau sửa nhãn tương phản, bổ sung kiểm tra kho cũ, bộ lọc flash và combo, lượt cuối đạt 2/2. Đã kiểm đăng nhập, 401/403, route quản trị, thêm sửa ngừng bán, điều chỉnh kho, lịch flash, đăng ký và đồng bộ giỏ, COD, chuyển trạng thái đến hoàn thành, lịch sử, biểu đồ, lọc hôm nay, CSV có SKU và chữ ký tệp XLSX. |
| Chất lượng | npm run lint, npm run typecheck và hai lượt next build --webpack thành công. Ở lần đo Chromium cục bộ, trang chủ đạt các ngưỡng TTFB dưới 2 giây, DOM dưới 5 giây, FCP dưới 3 giây và không tải GLB ban đầu. |
| Dữ liệu chính | Tạo forge_backup_v1_20261219, migrate deploy hai migration mới, không seed. So khớp ID và giá 37 sản phẩm, 37 số tồn, ID và vai trò 2 tài khoản, mã, tổng và trạng thái 1 đơn cùng giá và số lượng 1 dòng hàng. Chromium nhận HTTP 200 ở /, /san-pham, /san-pham/forge-01, /admin/login và đăng nhập tới /admin, không ghi nhận lỗi trang hoặc HTTP. |

[Ảnh QA ở 1440, 1280, 768 và 390 px](qa-2.0/). Ảnh admin là dữ liệu thử, không phản ánh doanh thu cửa hàng. Kiểm tra thủ công thấy nhãn lọc mờ trên nền sáng, đã sửa và xác nhận màu ở cả bốn kích thước.

## Tái hiện trên máy phát triển

Dùng cơ sở dữ liệu forge_qa riêng đã tạo trong cụm cục bộ. Lệnh seed chỉ dành cho DB QA mới. Dừng máy chủ QA trước khi dựng lại. Bài trình duyệt tạo đơn và tài khoản thử.

```sh
node scripts/qa.mjs npx prisma migrate deploy
node scripts/qa.mjs npm run seed
FORGE_DB_TEST=1 node scripts/qa.mjs npm test
node scripts/qa.mjs npm run build
node scripts/qa.mjs npm start -- --hostname localhost
# Terminal khác
node scripts/qa.mjs npx playwright test
```

## Hạn chế

Chưa xác minh bằng Safari, GPU điện thoại thật, trình đọc màn hình, máy in hoặc dịch vụ geocoding thực. Chưa có giao dịch ngân hàng thật, vận chuyển thật hay rig tư thế. Chưa kiểm hết mọi thao tác CRUD phụ và tình huống ngày tùy chỉnh. Xuất nhiều dòng qua chọn hàng, không có chỉnh sửa hàng loạt. Tài khoản dùng ADMIN và CUSTOMER. Không dùng số liệu QA làm cam kết hiệu năng sản xuất.

# Lưu trữ kiểm thử 1.0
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
