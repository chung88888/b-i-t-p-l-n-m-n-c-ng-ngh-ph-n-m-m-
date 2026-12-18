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

