# Nguồn gốc tài sản 3D Forge 2.0

| Tệp | Nguồn |
| --- | --- |
| `public/models/kurogane-07.glb` | Mô hình Kurogane-07 nguyên bản được sinh cho dự án bằng `src/components/three/build-demo.mjs`. Hình học, vật liệu, khớp, giáp, khiên và đạo cụ trong tệp đều được tạo từ mã này. |
| `public/textures/kurogane-hero.webp` | Ảnh tĩnh từ cùng GLB ở góc máy hero. |
| `public/textures/kurogane-studio.webp` | Ảnh tĩnh từ cùng GLB ở góc máy studio. |

Kurogane-07 là mecha minh họa do dự án tạo. Cảnh chiếu sáng dùng các tấm phản xạ hình học tạo tại chỗ. Three.js, React Three Fiber, Drei và GSAP là thư viện chạy viewer. Xem điều khoản của từng thư viện trong bản phân phối đang cài đặt.

Khi thay bằng tài sản khác, lưu tên tác giả, URL gốc hoặc bằng chứng quyền sử dụng, tên giấy phép, yêu cầu ghi công, phạm vi dùng thương mại và quyền tạo bản sửa đổi. Kiểm tra quyền của cả model, texture, ảnh tĩnh và clip chuyển động trước khi đưa vào dự án.

## Hình ảnh, chữ và bản đồ

Ảnh sản phẩm và hero là hình minh họa do ImageGen tạo cho dự án. Danh sách tệp gốc và các bản cắt có trong [nguồn ảnh](../public/images/PROVENANCE.md). Các ảnh chi tiết là ảnh phóng từ cùng hình minh họa, không phải góc chụp mới.

Barlow Condensed và Be Vietnam Pro được lưu cục bộ theo SIL Open Font License trong [Barlow](../src/app/fonts/Barlow-Condensed-OFL.txt) và [Be Vietnam Pro](../src/app/fonts/Be-Vietnam-Pro-OFL.txt).

Bản đồ dùng Leaflet và ghi công © OpenStreetMap contributors. Dữ liệu theo ODbL, xem [điều khoản](https://www.openstreetmap.org/copyright) và [chính sách tile](https://operations.osmfoundation.org/policies/tiles/). Máy chủ tra địa chỉ do đơn vị vận hành cấu hình riêng.
