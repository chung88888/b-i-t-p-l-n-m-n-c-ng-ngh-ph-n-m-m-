# Quy tắc
Đọc PROGRESS.md và TASKS.md trước khi tiếp tục. Điều phối qua Orca, tối đa ba Codex thực thi, không tạo thêm tác nhân con. Mỗi nhóm chỉ sửa module được giao, commit riêng, báo mã commit và kết quả. Dùng skill theo nhiệm vụ từ ~/.codex/skills gồm frontend-ui-engineering cho UI, test-driven-development khi kiểm thử, debugging-and-error-recovery khi sửa lỗi, code-review-and-quality khi review, code-simplification khi đơn giản hóa. Lập kế hoạch ngắn trước khi code. Tối đa hai vòng kiểm tra và sửa mỗi giai đoạn, ghi lỗi còn lại. Chỉ điều phối viên sửa cấu hình, dependency và tiến độ. Không commit .env. Dùng tiếng Việt.


Version 2.0 — đọc phân công trong TASKS.md. Tối đa ba worker Codex gpt-6.2-sol đồng thời qua Orca. Agent 3 độc quyền schema và migration, Agent 0 tích hợp và triển khai. Giữ database hiện tại, chỉ test ghi trên DB tách biệt. Chỉ đọc mục 2.0 trong tài liệu khi có khác biệt.

Tiếp tục từ checkpoint 2.0 trên chung. Các worktree forge2-* giữ bản dở dang trước tích hợp. Đối chiếu diff từng tệp trước khi nhận thay đổi từ worker tự nối lại. Không merge đè các bản sửa đã kiểm tra. Các ca ghi dùng forge_qa, không chạy seed hoặc test ghi trên forge.
