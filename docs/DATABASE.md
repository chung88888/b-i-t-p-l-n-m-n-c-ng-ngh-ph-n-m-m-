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
