import { Link } from "react-router-dom";
import { paymentMethods } from "../../mock/checkout-form.json";
import "./css/ShippingPaymentPage.css";

const instructions: Record<string, string> = {
    cash: "Khi nhận hàng, đối chiếu mã đơn và số tiền cần trả trước khi giao tiền cho nhân viên vận chuyển.",
    vnpay: "Chọn phương thức trên cổng thử nghiệm VNPAY. Sau khi thanh toán, quay lại Handmake để xem kết quả."
};

export default function ShippingPaymentPage() {
    return (
        <main className="shipping-guide">
            <div className="shipping-inner">
                <nav aria-label="Đường dẫn">
                    <Link to="/">Trang chủ</Link> / <Link to="/chinh-sach">Chính sách</Link>
                </nav>
                <h1>Vận chuyển và thanh toán</h1>

                <div className="shipping-columns">
                    <section>
                        <h2>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M3 17H1V5h13v12H7m7-9h5l4 5v4h-2m-4 0h-3m9-4h-9" />
                                <circle cx="5" cy="17" r="2" />
                                <circle cx="19" cy="17" r="2" />
                            </svg>
                            Giao và nhận hàng
                        </h2>
                        <h3>Địa chỉ nhận hàng</h3>
                        <p>Ghi rõ số nhà, tên đường, phường hoặc xã và tỉnh, thành phố. Kiểm tra lại số điện thoại để người giao hàng có thể liên lạc.</p>
                        <h3>Phí và thời gian giao hàng</h3>
                        <p>Trước khi đặt, hãy <Link to="/lien-he">liên hệ Handmake</Link> và cung cấp tên sản phẩm, số lượng cùng khu vực nhận hàng để xác nhận phí và ngày giao dự kiến.</p>
                        <h3>Khi nhận kiện hàng</h3>
                        <p>Kiểm tra bao bì và đối chiếu sản phẩm với đơn đã đặt. Nếu hàng bị vỡ hoặc thiếu, hãy giữ lại bao bì và chụp ảnh để gửi cho cửa hàng.</p>
                    </section>

                    <section>
                        <h2>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <rect x="2" y="4" width="20" height="16" rx="3" />
                                <path d="M2 9h20M6 15h4" />
                            </svg>
                            Phương thức thanh toán
                        </h2>
                        {paymentMethods.filter(method => instructions[method.id]).map(method => (
                            <div key={method.id}>
                                <h3>{method.label}</h3>
                                <p>{instructions[method.id]}</p>
                            </div>
                        ))}
                    </section>
                </div>
            </div>
        </main>
    );
}
