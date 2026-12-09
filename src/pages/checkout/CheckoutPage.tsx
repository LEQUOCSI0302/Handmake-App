import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { consumeOrder } from "../../store/cartSlice";
import { formatPrice } from "../../utils/formatPrice";
import defaultForm from "../../../mock/checkout-form.json";
import "./CheckoutPage.css";

interface Field {
    id: string; label: string; type: string; placeholder: string;
    halfWidth?: boolean; autoComplete?: string; numericKeyboard?: boolean; maxLength?: number;
}
interface Config {
    shippingFields: Field[];
    paymentMethods: { id: string; label: string; showCardFields: boolean }[];
    cardFields: Field[];
}
interface Line { id: number; quantity: number }
interface Payload { items: Line[]; shipping: Record<string, string>; payment: string; taxCode: string }
interface Quote { items: (Line & { name: string; subtotal: number })[]; total: number; requestId: string }
interface Receipt { orderId: string; total: number }

async function checkoutApi<T>(path: string, body?: object): Promise<T> {
    const response = await fetch("/api/checkout/" + path, body ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    } : undefined);
    if (!response.headers.get("content-type")?.includes("application/json")) {
        throw new Error(`/api/checkout/${path} trả HTTP ${response.status} nhưng không có JSON. Hãy mở trang bằng địa chỉ Local của npm run dev.`);
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "API thanh toán gặp lỗi.");
    return result;
}

function Fields({ fields, shipping = false }: { fields: Field[]; shipping?: boolean }) {
    return <div className="checkout-fields">{fields.map(field => (
        <label className={"checkout-field" + (field.halfWidth ? " checkout-half" : "")} key={field.id}>
            {field.label}
            {field.type === "textarea" ? <textarea name={field.id} rows={3} placeholder={field.placeholder} /> :
                <input name={field.id} type={field.type} autoComplete={field.autoComplete} required={shipping}
                    inputMode={field.numericKeyboard ? "numeric" : undefined} placeholder={field.placeholder} maxLength={field.maxLength} />}
        </label>
    ))}</div>;
}

export default function CheckoutPage() {
    const cart = useAppSelector(state => state.cart.items);
    const dispatch = useAppDispatch();
    const [config, setConfig] = useState<Config>(defaultForm);
    const [connectionError, setConnectionError] = useState("");
    const [attempt, setAttempt] = useState(0);
    const [payment, setPayment] = useState("cash");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const lock = useRef(false);
    const [review, setReview] = useState<{ quote: Quote; payload: Payload }>();
    const [receipt, setReceipt] = useState<Receipt>();
    const lines = cart.map(item => ({ id: item.product.id, quantity: item.quantity }));
    const total = cart.reduce((sum, item) => sum + item.quantity * item.product.price, 0);
    const method = config?.paymentMethods.find(option => option.id === payment);

    useEffect(() => {
        let active = true;
        setConnectionError("");
        checkoutApi<Config>("form").then(result => {
            if (!Array.isArray(result?.shippingFields) || !Array.isArray(result.paymentMethods) || !Array.isArray(result.cardFields)) {
                throw new Error("API trả cấu hình sai định dạng.");
            }
            if (active) {
                setConfig(result);
                setPayment(current => result.paymentMethods.some(option => option.id === current) ? current : result.paymentMethods[0]?.id ?? "");
            }
        }).catch(err => {
            if (active) setConnectionError(err instanceof Error ? err.message : "Không kết nối được API thanh toán.");
        });
        return () => { active = false; };
    }, [attempt]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (lock.current || !cart.length || !config) return;
        const fields = new FormData(event.currentTarget);
        lock.current = true;
        setBusy(true);
        setError("");
        try {
            if (review) {
                if (JSON.stringify(lines) !== JSON.stringify(review.payload.items)) {
                    setReview(undefined);
                    throw new Error("Giỏ hàng đã thay đổi. Vui lòng kiểm tra lại.");
                }
                const result = await checkoutApi<Receipt>("orders", { ...review.payload,
                    expectedTotal: review.quote.total, requestId: review.quote.requestId });
                setReceipt(result);
                dispatch(consumeOrder(review.payload.items));
            } else {
                const shipping = Object.fromEntries(config.shippingFields.map(field =>
                    [field.id, String(fields.get(field.id) ?? "").trim()]));
                const payload = { items: lines, shipping, payment, taxCode: String(fields.get("taxCode") ?? "").trim() };
                const quote = await checkoutApi<Quote>("quote", payload);
                setReview({ quote, payload });
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Gửi yêu cầu thất bại. Vui lòng thử lại.");
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    return <main className="checkout"><div className="checkout-inner">
        <h1>{receipt ? "Đã ghi nhận đơn hàng" : review ? "Xác nhận đặt hàng" : "Thanh toán"}</h1>
        {connectionError && <div role="alert">
            <p>Đang dùng biểu mẫu có sẵn. {connectionError}</p>
            <button type="button" onClick={() => setAttempt(n => n + 1)}>Kiểm tra lại API</button>
        </div>}
        {error && <p role="alert">{error}</p>}
        {receipt ? <section className="checkout-panel" role="status">
            <p>Mã đơn: {receipt.orderId}</p><p>Tổng tiền: {formatPrice(receipt.total)}</p>
            <p>Trạng thái: Chờ thanh toán (demo).</p><Link to="/san-pham">Tiếp tục mua sắm</Link>
        </section> : !cart.length ? <p>Giỏ hàng trống. <Link to="/san-pham">Chọn sản phẩm</Link></p>

        : <form className="checkout-columns" onSubmit={submit}>
            <section className="checkout-panel">
                <fieldset disabled={busy || !!review} hidden={!!review}>
                    <legend>Thông tin nhận hàng</legend><Fields fields={config.shippingFields} shipping />
                    <fieldset><legend>Phương thức thanh toán</legend>
                        {config.paymentMethods.map(option => <label key={option.id} className="checkout-choice">
                            <input type="radio" name="payment" checked={payment === option.id} onChange={() => setPayment(option.id)} />
                            {option.label}</label>)}
                    </fieldset>
                    {method?.showCardFields && <fieldset className="checkout-card">
                        <legend>Thông tin thẻ mẫu</legend><Fields fields={config.cardFields} />
                    </fieldset>}
                </fieldset>
                {review && <><h2>Thông tin nhận hàng</h2>
                    {config.shippingFields.filter(field => review.payload.shipping[field.id]).map(field =>
                        <p key={field.id}>{field.label}: {review.payload.shipping[field.id]}</p>)}
                    <p>Phương thức: {method?.label}</p>
                    {review.payload.taxCode && <p>Mã số thuế: {review.payload.taxCode}</p>}
                    <button type="button" disabled={busy} onClick={() => { setReview(undefined); setError(""); }}>Sửa thông tin</button></>}
            </section>
            <section className="checkout-panel checkout-summary">
                <h2>Đơn hàng của anh/chị</h2>
                <ul>{cart.map(({ product, quantity }) => {
                    const line = review?.quote.items.find(item => item.id === product.id);
                    return <li key={product.id}><img src={product.image} alt="" />
                        <div><strong>{line?.name ?? product.name}</strong><small>Số lượng: {line?.quantity ?? quantity}</small></div>
                        <span>{formatPrice(line?.subtotal ?? quantity * product.price)}</span></li>;
                })}</ul>
                <div className="checkout-total"><strong>Tổng thanh toán</strong><strong>{formatPrice(review?.quote.total ?? total)}</strong></div>
                <button className="checkout-primary" disabled={busy} type="submit">{busy ? "Đang xử lý…" : review ? "Xác nhận đặt hàng" : "Tiếp tục xác nhận"}</button>
            </section>
        </form>}
    </div></main>;
}
