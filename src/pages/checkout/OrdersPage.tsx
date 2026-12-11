import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { checkoutApi, orderHistoryToken, type CheckoutOrder } from "../../services/checkoutService";
import { consumeOrder } from "../../store/cartSlice";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { formatPrice } from "../../utils/formatPrice";
import "../css/CheckoutPage.css";

export default function OrdersPage() {
    const userId = useAppSelector(state => state.auth.user?.id);
    return <OrderList key={userId ?? "guest"} userId={userId} />;
}

function OrderList({ userId }: { userId?: number }) {
    const [orders, setOrders] = useState<CheckoutOrder[]>();
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);
    const hasCart = useAppSelector(state => state.cart.items.length > 0);
    const dispatch = useAppDispatch();
    const location = useLocation();
    const returnedId = new URLSearchParams(location.search).get("vnp_TxnRef");
    const returned = orders?.find(row => row.orderId === returnedId);
    const confirmed: CheckoutOrder | undefined = location.state?.owner === (userId ?? "guest")
        ? location.state.confirmedOrder
        : undefined;
    const visibleOrders = confirmed && !orders?.some(row => row.orderId === confirmed.orderId)
        ? [confirmed, ...(orders ?? [])]
        : orders;

    const numberedOrders = visibleOrders?.map((order, index, list) => ({
        order, number: list.length - index
    }));
    if (returned?.payment === "vnpay" && returned.status === "pending_processing" && numberedOrders) {
        const index = numberedOrders.findIndex(entry => entry.order.orderId === returnedId);
        if (index > 0) numberedOrders.unshift(...numberedOrders.splice(index, 1));
    }

    useEffect(() => {
        let active = true;
        let timer: number | undefined;
        async function load() {
            setError("");
            try {
                const token = orderHistoryToken(userId);
                const rows = await checkoutApi<CheckoutOrder[]>("orders", undefined, token);
                if (!Array.isArray(rows)) throw new Error("Danh sách đơn hàng sai định dạng.");
                if (!active) return;
                let waiting = false;
                for (const row of rows) {
                    if (row.payment !== "vnpay") continue;
                    const key = "handmake-vnpay:" + row.orderId;
                    const startedHere = localStorage.getItem(key) === token;
                    if (row.status === "pending_payment" && (startedHere || returnedId === row.orderId)) waiting = true;
                    if (startedHere && row.status !== "pending_payment") {
                        if (row.status === "pending_processing") dispatch(consumeOrder(row.items));
                        localStorage.removeItem(key);
                    }
                }
                setOrders(rows);
                if (waiting) timer = window.setTimeout(load, 5000);
            } catch (err) {
                if (active) setError(err instanceof Error ? err.message : "Không tải được đơn hàng.");
            }
        }
        void load();
        return () => { active = false; window.clearTimeout(timer); };
    }, [attempt, userId, confirmed?.orderId, dispatch, returnedId]);

    return <main className="checkout"><div className="checkout-inner">
        <h1>Đơn hàng của tôi</h1>
        {returned?.status === "pending_payment" && <p role="status">Đang xác nhận thanh toán với VNPAY…</p>}
        {returned?.payment === "vnpay" && returned.status === "pending_processing" && <p role="status">Thanh toán VNPAY thành công.</p>}
        {confirmed &&
            <p role="status">Đặt hàng thành công. Đơn mới đang chờ xử lý.</p>}
        {error ? <p role="alert">{error} <button onClick={() => setAttempt(n => n + 1)}>Thử lại</button></p>
            : !visibleOrders ? <p>Đang tải đơn hàng…</p> : !visibleOrders.length && <p>Anh/chị chưa có đơn hàng.</p>}
        {numberedOrders?.map(({ order, number }) => <article className="checkout-panel checkout-summary order-record" key={order.orderId}>
            <div className="checkout-summary-heading">
                <h2>{orders ? `Đơn hàng ${number}` : "Đơn hàng mới"}</h2>
                <strong>{order.status === "pending_processing" ? "Đang chờ xử lý" : order.status === "pending_payment" ? "Chờ thanh toán" : order.status === "payment_cancelled" ? "Đã hủy thanh toán" : order.status === "payment_failed" ? "Thanh toán thất bại" : order.status}</strong>
            </div>
            <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString("vi-VN")}</time>
            <ul>{order.items.map(item => <li key={item.id}><span>{item.quantity} ×</span>
                <strong>{item.name}</strong><span>{formatPrice(item.subtotal)}</span></li>)}</ul>
            <div className="checkout-total"><strong>Tổng tiền</strong><strong>{formatPrice(order.total)}</strong></div>
        </article>)}
        <p><Link to={hasCart ? "/thanh-toan/moi" : "/san-pham"}>{hasCart ? "Thanh toán giỏ hàng hiện tại" : "Tiếp tục mua sắm"}</Link></p>
    </div></main>;
}
