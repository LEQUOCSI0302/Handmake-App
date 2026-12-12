import { checkoutApi, orderHistoryToken, type CheckoutOrder } from "../../services/checkoutService";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { consumeOrder } from "../../store/cartSlice";
import { formatPrice } from "../../utils/formatPrice";
import defaultForm from "../../../mock/checkout-form.json";
import "../css/CheckoutPage.css";

interface Field {
    id: string; label: string; type: string; placeholder: string;
    halfWidth?: boolean; autoComplete?: string; numericKeyboard?: boolean; maxLength?: number;
}
interface Config {
    shippingFields: Field[];
    paymentMethods: { id: string; label: string; showCardFields: boolean }[];
    cardFields: Field[];
}
interface Voucher {
    code: string;
    title: string;
    type: "percent" | "amount";
    value: number;
    maxDiscount: number | null;
    minOrder: number;
    category: string | null;
    expiresAt: string;
}
type Values = Record<string, string>;

function validateShipping(values: Values): Values {
    const errors: Values = {};
    if (!values.name?.trim()) errors.name = "Vui lòng nhập họ tên người nhận.";
    if (!/^\+?\d{9,15}$/.test((values.phone ?? "").replace(/[\s().-]/g, ""))) {
        errors.phone = "Vui lòng nhập số điện thoại hợp lệ.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email?.trim() ?? "")) {
        errors.email = "Vui lòng nhập email hợp lệ, ví dụ an@example.com.";
    }
    if (!values.address?.trim()) errors.address = "Vui lòng nhập địa chỉ nhận hàng.";
    return errors;
}

interface FieldsProps {
    fields: Field[];
    values?: Values;
    errors?: Values;
    onChange?: (id: string, value: string) => void;
}

function Fields({ fields, values, errors = {}, onChange }: FieldsProps) {
    return <div className="checkout-fields">{fields.map(field => {
        const props = {
            id: "checkout-" + field.id,
            name: field.id,
            placeholder: field.placeholder,
            value: values ? values[field.id] ?? "" : undefined,
            required: Boolean(values && field.id !== "note"),
            "aria-invalid": Boolean(errors[field.id]),
            "aria-describedby": errors[field.id] ? "error-" + field.id : undefined,
            onChange: onChange ? (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                onChange(field.id, event.target.value) : undefined
        };
        return <label key={field.id} className={field.halfWidth ? "checkout-field checkout-half" : "checkout-field"}>
            {field.label}
            {field.type === "textarea" ? <textarea {...props} rows={3} /> :
                <input {...props} type={field.type} autoComplete={field.autoComplete}
                    inputMode={field.numericKeyboard ? "numeric" : undefined} maxLength={field.maxLength} />}
            {errors[field.id] && <small className="checkout-field-error" id={"error-" + field.id}>{errors[field.id]}</small>}
        </label>;
    })}</div>;
}

export default function CheckoutPage() {
    const cart = useAppSelector(state => state.cart.items);
    const dispatch = useAppDispatch();
    const [config, setConfig] = useState<Config>(defaultForm);
    const [connectionError, setConnectionError] = useState("");
    const [attempt, setAttempt] = useState(0);
    const [draft, setDraft] = useState<Values>({});
    const [attempted, setAttempted] = useState(false);
    const errors = attempted ? validateShipping(draft) : {};
    const [payment, setPayment] = useState("cash");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const lock = useRef(false);
    const pending = useRef<{ signature: string; requestId: string } | null>(null);
    const userId = useAppSelector(state => state.auth.user?.id);
    const navigate = useNavigate();
    const lines = cart.map(item => ({ id: item.product.id, quantity: item.quantity }));
    const subtotal = cart.reduce((sum, item) => sum + item.quantity * item.product.price, 0);
    const [vouchers, setVouchers] = useState<Voucher[]>([]);
    const [moVoucher, setMoVoucher] = useState(false);
    const [voucherChon, setVoucherChon] = useState("");
    function tinhGiam(v: Voucher): number {
        const base = v.category
            ? cart.filter(i => i.product.category === v.category)
                .reduce((s, i) => s + i.quantity * i.product.price, 0)
            : subtotal;
        if (base <= 0) return 0;
        if (v.type === "percent") {
            const giam = Math.floor(base * v.value / 100);
            return v.maxDiscount ? Math.min(giam, v.maxDiscount) : giam;
        }
        return Math.min(v.value, base);
    }

    function lyDoKhongDung(v: Voucher): string {
        if (v.expiresAt < new Date().toISOString().slice(0, 10)) return "Đã hết hạn";
        if (subtotal < v.minOrder) return `Đơn từ ${formatPrice(v.minOrder)}`;
        if (v.category && tinhGiam(v) === 0) return `Chỉ áp dụng cho ${v.category}`;
        return "";
    }

    const voucher = vouchers.find(v => v.code === voucherChon);
    const discount = voucher && !lyDoKhongDung(voucher) ? tinhGiam(voucher) : 0;
    const total = subtotal - discount;
    const method = config?.paymentMethods.find(option => option.id === payment);
    useEffect(() => {
        checkoutApi<Voucher[]>("vouchers")
            .then(setVouchers)
            .catch(() => setVouchers([]));
    }, []);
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
            const payload = { items: lines, shipping, payment, taxCode: String(fields.get("taxCode") ?? "").trim(), expectedTotal: total, voucherCode: discount > 0 ? voucherChon : "" };
            const signature = JSON.stringify([token, payload]);
            if (pending.current?.signature !== signature) {
                const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)),
                    byte => byte.toString(16).padStart(2, "0")).join("");
                pending.current = { signature, requestId };
            }
            const card = payment === "transfer" ? {
                bank: fields.get("bank"), cardholder: fields.get("cardholder"),
                cardNumber: fields.get("cardNumber"), expiry: fields.get("expiry")
            } : undefined;
            const result = await checkoutApi<CheckoutOrder>("orders", {
                ...payload, card, requestId: pending.current.requestId
            }, token);
            if (payment === "vnpay" && result?.orderId && result.status === "pending_payment" && result.paymentUrl) {
                localStorage.setItem("handmake-vnpay:" + result.orderId, token);
                window.location.assign(result.paymentUrl);
                return;
            }
            if (!result?.orderId || result.status !== "pending_processing" ||
                !result.createdAt || !Array.isArray(result.items) || !result.items.length || result.total !== total) {
                throw new Error("Chưa nhận được xác nhận lưu đơn. Vui lòng thử lại.");
            }
            dispatch(consumeOrder(lines));
            navigate("/thanh-toan", { replace: true, state: { confirmedOrder: result, owner: userId ?? "guest" } });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Gửi yêu cầu thất bại. Vui lòng thử lại.");
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    return <main className="checkout"><div className="checkout-inner">
        <h1>Thanh toán</h1>
        {connectionError && <div role="alert">
            <p>Đang dùng biểu mẫu có sẵn. {connectionError}</p>
            <button type="button" onClick={() => setAttempt(n => n + 1)}>Kiểm tra lại API</button>
        </div>}
        {error && <p role="alert">{error}</p>}
        {!cart.length ? <p>Giỏ hàng trống. <Link to="/san-pham">Chọn sản phẩm</Link></p>

        : <form className="checkout-columns" onSubmit={submit} noValidate>
            <section className="checkout-panel">
                <fieldset disabled={busy}>
                    <legend>Thông tin nhận hàng</legend><Fields fields={config.shippingFields} values={draft} errors={errors}
                        onChange={(id, value) => setDraft(current => ({ ...current, [id]: value }))} />
                    <fieldset><legend>Phương thức thanh toán</legend>
                        {config.paymentMethods.map(option => <label key={option.id} className="checkout-choice">
                            <input type="radio" name="payment" checked={payment === option.id} onChange={() => setPayment(option.id)} />
                            {option.label}</label>)}
                    </fieldset>
                    {method?.showCardFields && <fieldset className="checkout-card">
                        <legend>Thông tin thẻ mẫu</legend><Fields fields={config.cardFields} />
                    </fieldset>}
                </fieldset>
            </section>
            <section className="checkout-panel checkout-summary">
                <h2>Đơn hàng của anh/chị</h2>
                <ul>{cart.map(({ product, quantity }) => (
                    <li key={product.id}><img src={product.image} alt="" />
                        <div><strong>{product.name}</strong><small>Số lượng: {quantity}</small></div>
                        <span>{formatPrice(quantity * product.price)}</span></li>
                ))}</ul>
                <div className="checkout-voucher">
                    <button type="button" className="checkout-voucher-bar"
                            onClick={() => setMoVoucher(!moVoucher)}>
        <span>
            <i className="fa-solid fa-ticket" aria-hidden="true"></i> Voucher
        </span>
                        <span>
            {voucher && discount > 0
                ? `${voucher.code} (−${formatPrice(discount)})`
                : "Chọn voucher"}
        </span>
                    </button>
                    {moVoucher && (
                        <ul className="checkout-voucher-list">
                            {vouchers.map(v => {
                                const lyDo = lyDoKhongDung(v);
                                return (
                                    <li key={v.code}>
                                        <button type="button" disabled={!!lyDo}
                                                className={voucherChon === v.code
                                                    ? "checkout-voucher-item is-selected"
                                                    : "checkout-voucher-item"}
                                                onClick={() => setVoucherChon(
                                                    voucherChon === v.code ? "" : v.code)}>
                                            <strong>{v.code}</strong>
                                            <span>{v.title}</span>
                                            <small>{lyDo || `Hạn dùng: ${v.expiresAt}`}</small>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
                {discount > 0 && (
                    <div className="checkout-discount">
                        <span>Giảm voucher {voucher?.code}</span>
                        <span>−{formatPrice(discount)}</span>
                    </div>
                )}
                <div className="checkout-total"><strong>Tổng thanh toán</strong><strong>{formatPrice(total)}</strong></div>
                <button className="checkout-primary" disabled={busy} type="submit">{busy ? "Đang xử lý…" : "Xác nhận thanh toán"}</button>
            </section>
        </form>}
    </div></main>;
}
