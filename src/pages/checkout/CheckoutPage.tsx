import { useVouchers } from "../../hooks/useVouchers";
import { checkVoucher } from "../../utils/voucher";
import VoucherBox from "./VoucherBox";
import { checkoutApi, orderHistoryToken } from "../../services/checkoutService";
import { useEffect,useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { consumeOrder, selectCartTotal } from "../../store/cartSlice";
import { formatPrice } from "../../utils/formatPrice";
import { useCheckoutForm } from "../../hooks/useCheckoutForm";
import CheckoutFields from "./CheckoutFields";
import { validateShipping } from "../../utils/validateShipping";
import type { CheckoutOrder, Values } from "../../types/checkout";
import "../css/CheckoutPage.css";

export default function CheckoutPage() {
    const cart = useAppSelector(state => state.cart.items);
    const dispatch = useAppDispatch();
    const { config, connectionError, payment, setPayment, reloadForm } = useCheckoutForm();
    const [draft, setDraft] = useState<Values>({});
    const [attempted, setAttempted] = useState(false);
    const errors = attempted ? validateShipping(draft) : {};
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const lock = useRef(false);
    const pending = useRef<{ signature: string; requestId: string } | null>(null);
    const userId = useAppSelector(state => state.auth.user?.id);
    const navigate = useNavigate();
    useEffect(() => {
        if (!userId) {
            navigate("/tai-khoan", {
                replace: true,
                state: { from: "/thanh-toan/moi" }
            });
        }
    }, [userId, navigate]);
    const lines = cart.map(item => ({ id: item.product.id, quantity: item.quantity }));
    const subtotal = useAppSelector(selectCartTotal);
    const voucherApi = useVouchers();
    const [voucherCode, setVoucherCode] = useState("");
    const voucherItems = cart.map(({ product, quantity }) => ({
        category: product.category,
        subtotal: product.price * quantity
    }));
    const { discount, error: voucherError } = voucherCode
        ? checkVoucher(voucherCode, voucherApi.vouchers, voucherItems)
        : { discount: 0, error: "" };
    const total = subtotal - discount;
    const method = config.paymentMethods.find(option => option.id === payment);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (lock.current || !cart.length || voucherError) return;
        setAttempted(true);
        const invalid = Object.keys(validateShipping(draft))[0];
        if (invalid) {
            document.getElementById("checkout-" + invalid)?.focus();
            return;
        }
        const fields = new FormData(event.currentTarget);
        lock.current = true;
        setBusy(true);
        setError("");
        try {
            const shipping = Object.fromEntries(config.shippingFields.map(field =>
                [field.id, (draft[field.id] ?? "").trim()]));
            const token = orderHistoryToken(userId);
            const payload = {
                items: lines,
                shipping,
                payment,
                taxCode: String(fields.get("taxCode") ?? "").trim(),
                voucherCode,
                expectedTotal: total
            };
            const signature = JSON.stringify([token, payload]);
            if (pending.current?.signature !== signature) {
                const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)),
                    byte => byte.toString(16).padStart(2, "0")).join("");
                pending.current = { signature, requestId };
            }
            const card = payment === "transfer" ? {
                bank: fields.get("bank"),
                cardholder: fields.get("cardholder"),
                cardNumber: fields.get("cardNumber"),
                expiry: fields.get("expiry")
            } : undefined;
            const result = await checkoutApi<CheckoutOrder>("orders", {
                ...payload, card, requestId: pending.current.requestId
            }, token);
            if (payment === "vnpay" && result?.orderId && result.status === "pending_payment" && result.paymentUrl) {
                localStorage.setItem("handmake-vnpay:" + result.orderId, token);
                sessionStorage.setItem("handmake-vnpay-latest", result.orderId);
                window.location.assign(result.paymentUrl);
                return;
            }
            const expectedStatus = payment === "vnpay" ? "processed" : "pending_processing";
            if (!result?.orderId || result.status !== expectedStatus ||
                !result.createdAt || !Array.isArray(result.items) || !result.items.length || result.total !== total) {
                throw new Error("Chưa nhận được xác nhận lưu đơn. Vui lòng thử lại.");
            }
            if (payment === "vnpay") localStorage.removeItem("handmake-vnpay:" + result.orderId);
            const daMua: number[] = JSON.parse(
                localStorage.getItem("handmake-purchased") ?? "[]"
            );
            lines.forEach((line) => {
                if (!daMua.includes(line.id)) {
                    daMua.push(line.id);
                }
            });
            localStorage.setItem("handmake-purchased", JSON.stringify(daMua));
            dispatch(consumeOrder(lines));
            navigate("/thanh-toan", { replace: true, state: { confirmedOrder: result, owner: userId ?? "guest" } });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Gửi yêu cầu thất bại. Vui lòng thử lại.");
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    return <main className="checkout">
        <div className="checkout-inner">
            <h1>Thanh toán</h1>
            {connectionError && <div role="alert">
                <p>Đang dùng biểu mẫu có sẵn. {connectionError}</p>
                <button type="button" onClick={reloadForm}>Kiểm tra lại API</button>
            </div>}
            {error && <p role="alert">{error}</p>}
            {!cart.length ? (
                <p>Giỏ hàng trống. <Link to="/san-pham">Chọn sản phẩm</Link></p>
            ) : (
                <form className="checkout-columns" onSubmit={submit} noValidate>
                    <section className="checkout-panel">
                        <fieldset disabled={busy}>
                            <legend>Thông tin nhận hàng</legend>
                            <CheckoutFields
                                fields={config.shippingFields}
                                values={draft}
                                errors={errors}
                                onChange={(id, value) => setDraft(current => ({ ...current, [id]: value }))}
                            />
                            <fieldset>
                                <legend>Phương thức thanh toán</legend>
                                {config.paymentMethods.map(option => <label key={option.id} className="checkout-choice">
                                    <input
                                        type="radio"
                                        name="payment"
                                        checked={payment === option.id}
                                        onChange={() => setPayment(option.id)}
                                    />
                                    {option.label}
                                </label>)}
                            </fieldset>
                            {method?.showCardFields && <fieldset className="checkout-card">
                                <legend>Thông tin thẻ mẫu</legend>
                                <CheckoutFields fields={config.cardFields} />
                            </fieldset>}
                        </fieldset>
                    </section>
                    <section className="checkout-panel checkout-summary">
                        <h2>Đơn hàng của anh/chị</h2>
                        <ul>
                            {cart.map(({ product, quantity }) => (
                                <li key={product.id}>
                                    <img src={product.image} alt="" />
                                    <div>
                                        <strong>{product.name}</strong>
                                        <small>Số lượng: {quantity}</small>
                                    </div>
                                    <span>{formatPrice(quantity * product.price)}</span>
                                </li>
                            ))}
                        </ul>
                        <VoucherBox
                            {...voucherApi}
                            code={voucherCode}
                            onChange={setVoucherCode}
                            items={voucherItems}
                            disabled={busy}
                            discount={discount}
                        />
                        <div className="checkout-total">
                            <strong>Tổng thanh toán</strong>
                            <strong>{formatPrice(total)}</strong>
                        </div>
                        <button className="checkout-primary" disabled={busy || Boolean(voucherError)} type="submit">{busy ? "Đang xử lý…" : "Xác nhận thanh toán"}</button>
                    </section>
                </form>
            )}
        </div>
    </main>;
}
