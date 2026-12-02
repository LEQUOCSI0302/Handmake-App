import "./CheckoutPage.css";

const sampleItems = [
    { name: "Dây Treo Hình Mèo Nâu", image: "/images/ImagesProducts/1.jpg", quantity: 1, price: 180000 },
    { name: "Muỗng Gỗ Cán Cành Cây", image: "/images/ImagesProducts/2.jpg", quantity: 2, price: 190000 },
];

function money(amount: number) {
    return amount.toLocaleString("vi-VN") + " ₫";
}

export default function CheckoutPage() {
    const total = sampleItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

    return (
        <main className="checkout">
            <div className="checkout-inner">
                <h1>Thanh toán</h1>
                <div className="checkout-columns">
                    <section className="checkout-panel">
                        <h2>Thông tin nhận hàng</h2>

                        <div className="checkout-fields">
                            <label className="checkout-field">
                                Họ và tên
                                <input type="text" autoComplete="name" placeholder="Nhập họ và tên người nhận" />
                            </label>
                            <label className="checkout-field checkout-half">
                                Số điện thoại
                                <input type="tel" autoComplete="tel" placeholder="Nhập số điện thoại" />
                            </label>
                            <label className="checkout-field checkout-half">
                                Email
                                <input type="email" autoComplete="email" placeholder="Nhập địa chỉ email" />
                            </label>
                            <label className="checkout-field">
                                Địa chỉ nhận hàng
                                <input type="text" autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành" />
                            </label>
                            <label className="checkout-field">
                                Ghi chú (tùy chọn)
                                <textarea rows={3} placeholder="Ví dụ: Gọi trước khi giao hàng" />
                            </label>

                        </div>

                        <fieldset>
                            <legend>Phương thức thanh toán</legend>
                            <label className="checkout-choice">
                                <input type="radio" name="payment" defaultChecked /> Tiền mặt khi nhận hàng
                            </label>
                            <label className="checkout-choice">
                                <input type="radio" name="payment" /> Chuyển khoản ngân hàng
                            </label>
                        </fieldset>
                    </section>

                    <section className="checkout-panel checkout-summary">
                        <div className="checkout-summary-heading">
                            <h2>Đơn hàng mẫu</h2>
                            <span>{sampleItems.reduce((n, item) => n + item.quantity, 0)} sản phẩm</span>
                        </div>
                        <ul>{sampleItems.map(item => (
                            <li key={item.name}>
                                <img src={item.image} alt="" width="56" height="56" />
                                <div>
                                    <strong>{item.name}</strong>
                                    <small>{item.quantity} × {money(item.price)}</small>
                                </div>
                                <span>{money(item.quantity * item.price)}</span>
                            </li>
                        ))}</ul>
                        <div className="checkout-total">
                            <strong>Tổng thanh toán</strong>
                            <strong>{money(total)}</strong>
                        </div>
                        <button className="checkout-primary" type="button" disabled>Tiếp tục xác nhận</button>
                    </section>
                </div>
            </div>
        </main>
    );
}
