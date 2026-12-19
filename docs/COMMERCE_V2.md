# Commerce 2.0

## Cơ sở dữ liệu và tích hợp quản trị

- Migration `20261219120000_commerce_v2` trong checkpoint `b3ac13c` chỉ bổ sung schema, chỉ mục và dữ liệu mới. PostgreSQL cần hỗ trợ `pg_trgm` và tài khoản chạy migration cần quyền cài extension. Migration sinh SKU duy nhất cho sản phẩm cũ và ghi trạng thái cuối cùng đã biết cho đơn cũ. Giá vốn, thuộc tính chụp tại thời điểm bán và những trạng thái quá khứ chưa ghi vẫn để trống.
- `Product` có `sku`, `costPrice` (đồng trên mỗi sản phẩm, cho phép null) và `lowStockThreshold` (mặc định 5). `OrderItem` chụp giá vốn, grade, series, thương hiệu và danh mục tại lúc mua. Số liệu lợi nhuận của đơn thiếu giá vốn cần thể hiện phần chưa xác định.
- `saveProduct(data, actorId?)` trong `src/services/admin.ts` nhận SKU viết hoa duy nhất, giá vốn và ngưỡng tồn. Gọi từ endpoint quản trị sau khi xác thực ADMIN và kiểm tra đầu vào. Nếu đổi giá hiện tại, hàm ghi `PriceHistory.oldPrice/newPrice`. Nếu tồn thay đổi, hàm ghi `InventoryMovement.delta/balance` với lý do `ADJUSTMENT`. Người thực hiện có trong `actorId` và `AuditLog.actorId`, cùng `action/targetType/targetId/createdAt`.
- `transitionOrder(id, status, actorId?)`, `requestReturn(id, userId, reason)` và `resolveReturn(id, decision, actorId?)` nằm ở `src/services/checkout.ts`. Trạng thái trả hàng là `NONE`, `REQUESTED`, `APPROVED`, `REJECTED`. Duyệt chỉ khi đã nhận lại hàng và có yêu cầu đang chờ. Duyệt ghi hàng nhập lại, thu hồi điểm của đơn và ghi toàn bộ tiền hoàn nếu đơn đã thanh toán. Hủy trước giao cũng ghi nhập kho và tiền hoàn nếu đã thanh toán. Các khoản hoàn là số liệu nghiệp vụ nội bộ.
- `OrderEvent` ghi `status`, `returnStatus?`, `actorId?` và `createdAt`. Snapshot khách lọc theo chủ đơn và không trả actor, log tồn kho, lịch sử giá hoặc giá vốn. Điểm thành viên cộng 1 điểm trên mỗi 100.000 ₫ tiền hàng sau giảm giá khi hoàn thành đơn đã trả tiền. Tài khoản theo dõi sản phẩm hết hàng và thấy trạng thái hàng đã về trong sổ theo dõi.
- Hành động `product` của `POST /api/forge` giữ hành vi cũ với luồng tạo/sửa sản phẩm sao chép từ snapshot. Quản lý SKU dùng `saveProduct` qua API quản trị riêng. Các hành động quản trị cũ tiếp tục kiểm tra ADMIN, và `order` chuyển tiếp tới cùng dịch vụ giao dịch.

## API cửa hàng

- `GET /api/search?q=` trả `{ products, categories, popular }`. Tối đa 10 sản phẩm đang bán với ảnh chính, tên, SKU, grade, series, thương hiệu, danh mục, giá và tồn. Chỉ mục trigram tìm tập ứng viên có giới hạn, sau đó cùng bộ so khớp với PLP lọc tiếng Việt không dấu và lỗi gõ một ký tự. `SearchPanel` nhận `{ onClose }`, còn `matchesProduct(product, query)` ở `@/lib/search`. `trackSearch` ghi tần suất nhãn danh mục có trong catalog khi người dùng chọn hoặc gửi tìm kiếm.
- `quote` nhận `items`, `code` và `deliveryMethod?`. `checkout` nhận thêm `requestId` UUID, `shipping`, `method` và `expectedTotal?` để đối chiếu số tiền khách đã xác nhận. Mặc định `STANDARD` với phí 30.000 ₫ hoặc miễn phí từ 1.500.000 ₫. `EXPRESS` 60.000 ₫. Thời gian hiển thị là ước tính. Cấu hình `FORGE_PICKUP_ADDRESS` mở `PICKUP` miễn phí, với địa chỉ nhận thay bằng địa chỉ cấu hình của cửa hàng.
- Tài khoản dùng `mergeCart` với UUID tùy chọn để retry không nhân đôi, `cancelOrder` cho đơn chờ xác nhận hoặc đã xác nhận, `requestReturn` với lý do, `reorder` theo tồn kho hiện tại và `restock` với `productId/subscribed`. Đánh giá yêu cầu đơn đã hoàn thành, đã thanh toán và chưa duyệt trả hàng. Địa chỉ có `ward`, `latitude`, `longitude` tùy chọn, với tọa độ đi thành cặp.
- `COD` được ghi đã thanh toán khi hoàn thành đơn. `BANK` là chế độ thử nghiệm lưu trạng thái chờ. Khi tích hợp VNPay, MoMo hoặc VietQR, thêm phương thức và bảng giao dịch thanh toán có khóa duy nhất theo đơn và mã tham chiếu của nhà cung cấp. Khởi tạo giao dịch với số tiền đã chốt sau khi commit đơn. Webhook cần xác thực chữ ký, số tiền, tiền tệ và mã đơn trước khi cập nhật thanh toán trong giao dịch idempotent. Mọi lệnh thanh toán và hoàn tiền thật chạy qua adapter máy chủ.

## Bản đồ

Leaflet tải theo yêu cầu. Ghim có thể kéo hoặc đặt bằng cách chạm bản đồ. Trình duyệt chỉ hỏi quyền định vị khi khách bấm **Dùng vị trí của tôi**. Người dùng có thể tiếp tục bằng địa chỉ nhập tay. Các lớp gạch bản đồ trực tuyến hiển thị ghi công OpenStreetMap và dùng bộ nhớ đệm của trình duyệt. [Chính sách gạch bản đồ OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/)

Để bật tìm kiếm địa chỉ và tra ngược, đặt `FORGE_GEOCODE_URL` thành URL HTTPS của dịch vụ geocoding được cấp quyền, tương thích đường dẫn `/search` và `/reverse` cùng định dạng JSONv2. Chỉ gửi tên đường/khu vực hoặc tọa độ khi người dùng chọn tra cứu. Máy chủ khóa và giới hạn toàn hệ thống một lần gọi mỗi giây, đồng thời lưu đệm kết quả trong 24 giờ. Máy chủ Nominatim công cộng bị chặn theo chính sách sử dụng của OpenStreetMap. [Chính sách sử dụng Nominatim](https://operations.osmfoundation.org/policies/nominatim/)

## Flash sale

Admin gửi `POST /api/forge` với `{ action: "flashSale", productId, sale: { price, startsAt, endsAt } }`. Hai mốc thời gian dùng ISO 8601 có múi giờ, ví dụ `2026-12-20T19:00:00+07:00`. `price` là số nguyên VND nhỏ hơn giá hiện hành của sản phẩm. Mỗi sản phẩm có một lịch. Gửi `sale: null` để bỏ lịch. Khi lưu, thời điểm kết thúc phải ở tương lai và sau thời điểm bắt đầu. Chỉ ADMIN hoạt động được sửa lịch.

Trong snapshot và kết quả tìm kiếm, `flashSale` có dạng `{ price, startsAt, endsAt }` với thời gian UTC cho lịch hợp lệ chưa hết hạn, hoặc `null`. Trong khoảng từ lúc bắt đầu đến ngay trước lúc kết thúc, `price` là giá flash sale và `oldPrice` là giá gốc hiện hành. Máy chủ tính giá lúc báo giá và lúc tạo đơn, sau đó chụp giá giao dịch vào đơn. Thay đổi giá gốc xuống bằng hoặc dưới giá flash sale làm ưu đãi tự ngưng áp dụng. Sản phẩm giữ nguyên giá quản trị lưu trong cơ sở dữ liệu. Cửa hàng có thể dùng thời gian trong phản hồi để cập nhật đếm ngược và tải lại giá tại hai mốc.

## Ảnh đánh giá

Gửi `POST /api/reviews` bằng `FormData` cùng nguồn với các trường `productId`, `rating` (chuỗi số nguyên 1–5), `body` và `photo` tùy chọn. Chấp nhận một ảnh JPEG, PNG hoặc WebP tối đa 3 MiB. Máy chủ giải mã, thu nhỏ ảnh còn tối đa 1024 px mỗi chiều và lưu dưới dạng WebP đã loại metadata. Đặt `removePhoto=true` để xóa ảnh hiện có. Bỏ cả `photo` và `removePhoto` để giữ ảnh. Hành động JSON `review` cũ ở `POST /api/forge` tiếp tục nhận `productId`, `rating`, `body` và tùy chọn `removePhoto` kiểu boolean.

Điều kiện mua hàng và kiểm duyệt áp dụng cho cả nội dung và ảnh. Phản hồi ghi là `{ ok: true }`. Snapshot chỉ trả `Review.photoUrl` hoặc `null`. Đường dẫn `GET /api/reviews/{id}/photo` trả WebP cho đánh giá đã duyệt của sản phẩm đang bán. ADMIN hoạt động có thể xem ảnh trước khi duyệt theo cùng đường dẫn có phiên đăng nhập. Khi hiển thị ảnh, dùng truy cập trực tiếp cùng nguồn hoặc Next Image với `unoptimized` để việc thu hồi kiểm duyệt có hiệu lực ngay. Không cần thư mục upload hoặc dịch vụ lưu ảnh bên ngoài.

Server Node.js cần bản Sharp đi kèm bộ cài optional dependencies của Next.js để xử lý ảnh.
