# Giao tiếp
src/types/forge.ts là chuẩn JSON, ID string, tiền nguyên đồng, ngày ISO, height cm, difficulty/detail 1–5. category "Mô hình" hoặc tên loại phụ kiện. Ảnh /images/01.webp đến /images/37.webp, 01–30 kit, 31–37 phụ kiện. model null hoặc "demo" hoặc đường dẫn /models/*.glb.
Server Component gọi import {getSnapshot} from '@/services/snapshot' trả Promise<Snapshot> theo phiên. GET /api/forge cũng trả Snapshot. Admin thấy tất cả, khách chỉ thấy hàng active, review visible và dữ liệu cá nhân, mảng quản trị rỗng. Auth.js credentials email/password qua next-auth/react signIn, signOut. POST /api/forge JSON {action,...fields} thành công trả {ok:true} kèm trường dưới, lỗi HTTP 4xx {error:string}. Refetch sau ghi.
- register name email password, profile name phone, password currentPassword password
- address data:Address bỏ id nếu tạo, deleteAddress id
- cart items:Line[] thay thế, mergeCart items:Line[] khi đăng nhập (cộng, giới hạn kho). Guest dùng localStorage.
- wishlist productId toggle, collection data:Entry, removeCollection productId
- review productId rating body
- quote items:Line[] code:string (cho phép rỗng) trả thêm {subtotal,shipping,discount,total}, phí theo shippingFee trước giảm, giảm làm tròn xuống
- checkout items code method shipping:Shipping requestId:UUID trả thêm {order:Order}, cả guest, xóa giỏ server. BANK demo chờ thanh toán. 
- admin lưu bằng action product/category/coupon/article/banner và data đúng type tương ứng, bỏ id khi tạo, bỏ sold rating createdAt khi lưu Product. Tắt bán active false. deleteCategory/deleteArticle/deleteBanner id. moderate id visible. customer id disabled. order id status theo thứ tự, hủy trước khi giao.
- 3D default export @/components/three/Viewer props {hero?:boolean; model?:string|null; poster?:string}. hero lấp đầy parent position relative, poster tĩnh, nút bật 3D góc dưới phải. Viewer đầy đủ khi hero=false. 



## 2.0
Agent 1 imports default SearchPanel from @/components/search/SearchPanel with props {onClose:()=>void} inside accessible Dialog when open, and named matchesProduct(product:Product,query:string):boolean from @/lib/search for PLP. Agent 3 implements both and GET /api/search?q=. Product.sku string. Store keeps useForge API and Viewer API. Admin uses separate /admin/(protected) layout and /admin/login, guards ADMIN and disabled users, dedicated /api/admin endpoints with Zod and same origin. Preserve CUSTOMER and ADMIN roles. No cost or internal logs in public snapshots.

Agent 3 owns additive migration. Product.sku unique backfill, costPrice Int? and lowStockThreshold Int default 5. OrderItem.costPrice Int? per unit and grade, series, brand, category snapshots nullable string. Address and Order ward, latitude, longitude optional. Order.deliveryMethod, returnStatus and refundedAmount. InventoryMovement records delta, balance, reason, productId, orderId?, actorId?, createdAt. PriceHistory tracks old/new prices, AuditLog tracks actor/action/target/time, OrderEvent tracks status history. Agent 3 implement movements and price history on saveProduct and transitions, SKU cost threshold in admin-only product updates, requestReturn + resolveReturn transaction. Document final field and API details in docs/COMMERCE_V2.md for Agent 4. Do not overwrite existing db. No new role without full authorization. Agent 4 reads DB directly on server only after session check. Keep legacy actions working.

### Tích hợp af14ba8
Xem [hợp đồng thương mại](COMMERCE_V2.md) cho chi tiết. GET /api/search?q= giới hạn 100 ký tự. POST /api/forge nhận thêm deliveryMethod STANDARD, EXPRESS hoặc PICKUP và expectedTotal tùy chọn. resolveReturn dùng id và decision APPROVED hoặc REJECTED. Admin gọi saveProduct(data, actorId), transitionOrder(id, status, actorId) và resolveReturn(id, decision, actorId) sau khi xác thực quyền. Giá vốn chỉ đọc qua kênh quản trị.

## Quản trị 2.0

Session ADMIN đang hoạt động bắt buộc với mọi API dưới /api/admin. Phiên thiếu nhận 401, sai quyền nhận 403. POST /api/admin/mutations dùng JSON cùng nguồn, action product với data gồm sku, costPrice và lowStockThreshold. Khi sửa phải giữ đúng số tồn hiện tại. Dùng adjustStock với id và delta khác 0 để nhập xuất. API /api/forge cũ bỏ qua sku khi lưu sản phẩm. Dùng API mới để đặt SKU. Lịch flashSale và ảnh multipart tuân theo [Commerce](COMMERCE_V2.md).

GET /api/admin/resources/{section}/export nhận format=csv hoặc xlsx, q, filter và ids phân cách bằng dấu phẩy. Tối đa 10.000 hàng cho danh sách. Với section reports, truyền preset, bucket, from, to, category, grade và series theo [quy ước báo cáo](ANALYTICS.md). Dữ liệu nhạy cảm không cache.
