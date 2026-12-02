import { useState } from "react";
import "./CheckoutPage.css";

const sampleItems = [
    { name: "Dây Treo Hình Mèo Nâu", image: "/images/ImagesProducts/1.jpg", quantity: 1, price: 180000 },
    { name: "Muỗng Gỗ Cán Cành Cây", image: "/images/ImagesProducts/2.jpg", quantity: 2, price: 190000 },
];

function money(amount: number) {
    return amount.toLocaleString("vi-VN") + " ₫";
}

export default function CheckoutPage() {
    const [payment, setPayment] = useState<"cash" | "transfer">("cash");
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
                                <input type="radio" name="payment" value="cash" checked={payment === "cash"}
                                    onChange={() => setPayment("cash")} />
                                Tiền mặt khi nhận hàng
                            </label>
                            <label className="checkout-choice">
                                <input type="radio" name="payment" value="transfer" checked={payment === "transfer"}
                                    onChange={() => setPayment("transfer")} />
                                Chuyển khoản ngân hàng
                            </label>
                        </fieldset>
                        {payment === "transfer" && (
                            <fieldset className="checkout-card">
                                <legend>Thông tin thẻ mẫu</legend>
                                <div className="checkout-fields">
                                    <label className="checkout-field">
                                        Tên ngân hàng
                                        <input type="text" autoComplete="off" placeholder="Tên ngân hàng phát hành thẻ" />
                                    </label>
                                    <label className="checkout-field">
                                        Tên chủ thẻ
                                        <input type="text" autoComplete="off" placeholder="NGUYEN VAN A" />
                                    </label>
                                    <label className="checkout-field checkout-half">
                                        Số thẻ
                                        <input type="text" inputMode="numeric" autoComplete="off" maxLength={23}
                                            placeholder="0000 0000 0000 0000" />
                                    </label>
                                    <label className="checkout-field checkout-half">
                                        Ngày hết hạn
                                        <input type="text" autoComplete="off" maxLength={5} placeholder="MM/YY" />
                                    </label>
                                    <label className="checkout-field">
                                        Mã số thuế (tùy chọn)
                                        <input type="text" name="taxCode" autoComplete="off"
                                            placeholder="Nhập mã số thuế" />
                                    </label>
                                </div>
                            </fieldset>
                        )}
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
