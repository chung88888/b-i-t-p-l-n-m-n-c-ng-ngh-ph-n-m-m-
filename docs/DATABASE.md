# PostgreSQL
```mermaid
erDiagram
User ||--o{ Account : connects
User ||--o{ Session : opens
User ||--o{ Address : saves
User ||--o| Cart : owns
Cart ||--o{ CartItem : contains
Product ||--o{ CartItem : references
User |o--o{ Order : places
Order ||--|{ OrderItem : snapshots
Order ||--|| Payment : records
Coupon |o--o{ Order : discounts
Product ||--o{ OrderItem : references
Grade |o--o{ Product : classifies
Series |o--o{ Product : groups
Category ||--o{ Product : contains
Brand ||--o{ Product : makes
Product ||--|| Inventory : counts
Product ||--o{ ProductImage : illustrates
Product ||--o| ProductModel3D : previews
Product ||--o| ProductSpecification : describes
Product ||--o{ Review : receives
User ||--o{ Review : writes
User ||--o{ Wishlist : likes
Product ||--o{ Wishlist : listed
User ||--o| Collection : stores
Collection ||--o{ CollectionItem : includes
Product ||--o{ CollectionItem : saved
```
Article và Banner quản lý nội dung. Tiền nguyên VNĐ. OrderItem lưu tên và giá, CollectionItem lưu giá lúc thêm. Order.requestId duy nhất. Inventory.stock có CHECK >= 0 và cập nhật có điều kiện trong transaction. Ngừng bán bằng active=false.



## 2.0
Giữ PostgreSQL forge và lịch sử. Migration bổ sung, đối chiếu dữ liệu trước và sau. Giá vốn cũ chưa biết để null. Tách DB QA. Xem hợp đồng 2.0 cho các trường mới dự kiến.

Migration 20261219120000_commerce_v2 chạy trong transaction và cần pg_trgm. Đã chạy thử trên forge_qa. Mỗi đơn kế thừa một OrderEvent theo updatedAt. Không suy diễn các mốc trước đó. Product có SKU duy nhất, costPrice tùy chọn và lowStockThreshold. OrderItem lưu giá vốn và phân loại khi đặt hàng. CartMerge lưu khóa đồng bộ theo tài khoản. Address và Order lưu ward và tọa độ tùy chọn.
```mermaid
erDiagram
  User ||--o{ CartMerge : retries
  User ||--o{ RestockSubscription : requests
  Product ||--o{ RestockSubscription : alerts
  Product ||--o{ PriceHistory : changes
  Product ||--o{ InventoryMovement : moves
  Order |o--o{ InventoryMovement : generates
  Order ||--o{ OrderEvent : tracks
```

## Nâng cấp PostgreSQL 2.0

Migration 20261219120000_commerce_v2 tạo SKU duy nhất, mốc trạng thái cho đơn cũ, chỉ mục pg_trgm, thông tin giao nhận và dữ liệu giá vốn có thể trống. 20261219130000_commerce_promotions_photos lưu mỗi lịch giảm giá theo productId và mỗi ảnh WebP theo reviewId. Đơn trước nâng cấp giữ giá và số lượng. Giá vốn thiếu không được suy đoán.

```mermaid
erDiagram
  Product ||--o| FlashSale : schedules
  Product ||--o{ PriceHistory : tracks
  Product ||--o{ InventoryMovement : moves
  Order o|--o{ InventoryMovement : affects
  Order ||--o{ OrderEvent : tracks
  User ||--o{ RestockSubscription : watches
  Product ||--o{ RestockSubscription : alerts
  User ||--o{ CartMerge : deduplicates
  Review ||--o| ReviewPhoto : contains
```

AuditLog ghi người thực hiện và đối tượng. SearchQuery lưu từ khóa phục vụ gợi ý. Xem prisma/schema.prisma cho các ràng buộc chi tiết.
