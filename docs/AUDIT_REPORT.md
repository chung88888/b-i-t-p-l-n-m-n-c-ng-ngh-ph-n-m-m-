# Audit GUNDAM FORGE 1.0 trước nâng cấp

Checkpoint checkpoint/forge-v1-78b48bc, nhánh chung sạch. PostgreSQL forge có 37 sản phẩm, 2 người dùng và 1 đơn trước nâng cấp. Bảo toàn lịch sử bằng migration bổ sung. Không chạy seed lại trên forge.

## Phạm vi và bằng chứng

Playwright Chromium trên localhost:3000 chụp 69 ảnh tại /private/tmp/forge2-before (1440, 1280, 768 và 390 px, thêm dashboard có phiên). Đã chờ tiêu đề thực thay cho skeleton ở lượt thứ hai. Trang chủ, danh mục, chi tiết, giỏ, thanh toán, tài khoản, 3D, bộ sưu tập, gợi ý, Hangar, hướng dẫn, tin tức, so sánh, yêu thích, quản trị và hai trang bài chi tiết đều phản hồi 200. API /api/forge, Auth.js session và providers trả 200. Snapshot khách 26.325 byte, không trả đơn người khác. Đã đăng nhập Admin thử qua Auth.js. Chưa bấm mọi nút hoặc phát sinh giao dịch trong đợt audit trên dữ liệu thật.

## Phát hiện theo ưu tiên

1. /admin/login và /admin/products trả 404. /admin dùng chung header và footer mua hàng, một component quản lý bằng tab và không có đường dẫn riêng cho báo cáo. Backend có chặn thao tác quản trị cho khách. Thiếu sổ nhập xuất, giá vốn, SKU, lịch sử giá và ngưỡng tùy chỉnh. Dashboard dùng đơn thực nhưng thiếu kỳ so sánh, hoàn trả, lợi nhuận, đa chiều, phân trang và xuất tệp.
2. /api/search trả 404. site-shell lọc tên từ snapshot đã tải, thiếu mã, fuzzy, lịch sử, phím điều hướng và gợi ý danh mục. Trang danh mục lọc client, bộ lọc chiếm hết màn hình 390 px. Toàn bộ catalog, bài viết và review được tải theo snapshot trên mỗi trang. Cần giới hạn gợi ý ở DB, tránh lộ giá vốn.
3. purchase.tsx dùng một form, phí cố định theo ngưỡng, không có bản đồ, phương án giao, tọa độ hoặc bước duyệt lại. Đã có cart khách, mergeCart, Zod, requestId, kiểm giá và giao dịch kho. Thiếu hủy của khách, đổi trả, timeline, mua lại. saveReview chỉ kiểm tra sản phẩm hoạt động, thiếu ràng buộc đã mua.
4. Rà 26 model Prisma và các quan hệ, index, CHECK, khóa duy nhất. OrderItem có giá bán nhưng thiếu giá vốn và nhóm hàng lúc mua. Order lưu trạng thái cuối, không có lịch sử sự kiện. Address thiếu phường/xã và tọa độ. Payment hỗ trợ COD và BANK demo. Không có cơ sở để suy diễn giá vốn lịch sử.
5. Viewer có tách cụm và đổi màu thực nhưng thiếu bộ khung lộ ra sau tháo giáp, X-ray, tiến trình lắp và vật liệu riêng. GLB minh họa không có rig. Không gắn nhãn Gundam chính thức.
6. 37 sản phẩm có 37 ảnh minh họa. Gallery chỉ có một góc mỗi mẫu. Trang chi tiết có hai CTA đỏ cạnh tranh. Thiếu mega menu, drawer giỏ, sản phẩm vừa xem, combo, cảnh báo có hàng, điểm, ảnh review và trung tâm trợ giúp. Giá, mô tả, thông số và ngày phát hành là seed, phí vận chuyển mô phỏng. Chưa xác nhận nút chết cụ thể qua audit đọc, cần QA độc lập với DB riêng.

Các phần đã nối backend cần giữ gồm tài khoản, giỏ, quote, checkout, wishlist, collection, reviews, quản lý sản phẩm, đơn, coupon và nội dung. Các tính năng chưa có sẽ được kiểm tra theo từng luồng, không suy ra từ HTTP 200.

## Đối chiếu sau tích hợp 2.0

Đã thay portal dạng tab bằng layout riêng, thêm tìm kiếm PostgreSQL, checkout 5 bước, lịch sử nghiệp vụ, báo cáo, viewer nhiều lớp, quản lý khuyến mãi và ảnh đánh giá. Danh mục vẫn dùng snapshot để lọc trên trình duyệt. Khi dữ liệu lớn cần chuyển phân trang catalog sang máy chủ. Đối chiếu phạm vi chạy thực tế và giới hạn trong TEST_REPORT.md.
