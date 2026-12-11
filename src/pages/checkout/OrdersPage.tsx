import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { checkoutApi, orderHistoryToken, type CheckoutOrder } from "../../services/checkoutService";
import { useAppSelector } from "../../store/hooks";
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
    const location = useLocation();
    const confirmed: CheckoutOrder | undefined = location.state?.owner === (userId ?? "guest")
        ? location.state.confirmedOrder
        : undefined;
    const visibleOrders = confirmed && !orders?.some(row => row.orderId === confirmed.orderId)
        ? [confirmed, ...(orders ?? [])]
        : orders;

    useEffect(() => {
        let active = true;
        async function load() {
            setError("");
            try {
                const rows = await checkoutApi<CheckoutOrder[]>("orders", undefined, orderHistoryToken(userId));
                if (!Array.isArray(rows)) throw new Error("Danh sách đơn hàng sai định dạng.");
                if (active) setOrders(rows);
            } catch (err) {
                if (active) setError(err instanceof Error ? err.message : "Không tải được đơn hàng.");
            }
        }
        void load();
        return () => { active = false; };
    }, [attempt, userId, confirmed?.orderId]);

    return <main className="checkout"><div className="checkout-inner">
        <h1>Đơn hàng của tôi</h1>
        {confirmed &&
            <p role="status">Đặt hàng thành công. Đơn mới đang chờ xử lý.</p>}
        {error ? <p role="alert">{error} <button onClick={() => setAttempt(n => n + 1)}>Thử lại</button></p>
            : !visibleOrders ? <p>Đang tải đơn hàng…</p> : !visibleOrders.length && <p>Anh/chị chưa có đơn hàng.</p>}
        {visibleOrders?.map(order => <article className="checkout-panel checkout-summary order-record" key={order.orderId}>
            <div className="checkout-summary-heading">
                <h2>Đơn {order.orderId}</h2>
                <strong>{order.status === "pending_processing" ? "Đang chờ xử lý" : order.status}</strong>
            </div>
            <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString("vi-VN")}</time>
            <ul>{order.items.map(item => <li key={item.id}><span>{item.quantity} ×</span>
                <strong>{item.name}</strong><span>{formatPrice(item.subtotal)}</span></li>)}</ul>
            <div className="checkout-total"><strong>Tổng tiền</strong><strong>{formatPrice(order.total)}</strong></div>
        </article>)}
        <p><Link to={hasCart ? "/thanh-toan/moi" : "/san-pham"}>{hasCart ? "Thanh toán giỏ hàng hiện tại" : "Tiếp tục mua sắm"}</Link></p>
    </div></main>;
}
