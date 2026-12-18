import Link from 'next/link'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'

export const metadata = { title: 'Hỗ trợ và câu hỏi thường gặp' }

export default function SupportPage() {
  return <div className="page-shell support-page">
    <header className="page-heading"><h1>Hỗ trợ</h1><p>Tìm thông tin trước khi đặt hàng hoặc mở lại một đơn bạn đã mua.</p></header>
    <div className="support-layout">
      <nav className="support-index" aria-label="Chủ đề hỗ trợ">
        <a href="#giao-hang">Giao hàng & thanh toán <ArrowRight size={16} /></a>
        <a href="#bao-hanh">Bảo hành & đổi trả <ArrowRight size={16} /></a>
        <a href="#lap-rap">Lắp ráp & bảo quản <ArrowRight size={16} /></a>
      </nav>
      <div className="support-topics">
        <section id="giao-hang"><h2>Giao hàng & thanh toán</h2>
          <details><summary>Khi nào được miễn phí giao hàng? <ChevronDown size={19} /></summary><p>Gundam Forge giao hàng toàn quốc. Ưu đãi miễn phí giao hàng từ 1.500.000 ₫. Xem mức phí áp dụng cho địa chỉ và phương thức giao của bạn ở bước thanh toán.</p></details>
          <details><summary>Tôi có thể trả tiền khi nhận hàng không? <ChevronDown size={19} /></summary><p>Có. Chọn thanh toán khi nhận hàng (COD) khi đặt đơn. Chuyển khoản hiện ở chế độ thử nghiệm.</p></details>
          <details><summary>Tôi theo dõi đơn hàng ở đâu? <ChevronDown size={19} /></summary><p>Mở <Link className="text-link" href="/tai-khoan">Tài khoản và đơn hàng</Link> để xem trạng thái và chi tiết đơn đã đặt.</p></details>
        </section>
        <section id="bao-hanh"><h2>Bảo hành & đổi trả</h2>
          <details><summary>Tôi xem thông tin bảo hành ở đâu? <ChevronDown size={19} /></summary><p>Điều kiện bảo hành tùy theo sản phẩm và phụ kiện. Kiểm tra thông tin đính kèm hộp sản phẩm và giữ mã đơn để đối chiếu nếu có lỗi hoặc thiếu chi tiết.</p></details>
          <details><summary>Tôi gửi yêu cầu đổi trả như thế nào? <ChevronDown size={19} /></summary><p>Mở đơn đã mua trong tài khoản để kiểm tra lựa chọn đổi trả. Giữ hộp, phụ kiện và ảnh tình trạng sản phẩm để đối chiếu khi gửi yêu cầu.</p></details>
        </section>
        <section id="lap-rap"><h2>Lắp ráp & bảo quản</h2>
          <details><summary>Tôi nên bắt đầu với kit và dụng cụ nào? <ChevronDown size={19} /></summary><p>Dùng <Link className="text-link" href="/goi-y">gợi ý chọn kit</Link> để lọc theo kinh nghiệm và ngân sách. Trang <Link className="text-link" href="/huong-dan">hướng dẫn lắp ráp</Link> có bài về dụng cụ và bảo quản mô hình.</p></details>
        </section>
        <div><Button asChild variant="outline"><Link href="/tai-khoan">Mở tài khoản và đơn hàng <ArrowRight size={17} /></Link></Button></div>
      </div>
    </div>
  </div>
}
