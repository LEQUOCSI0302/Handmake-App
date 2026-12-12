import { Link } from "react-router-dom";
import { useAppSelector } from "../../store/hooks";
import { useOrders } from "../../hooks/useOrders";
import OrderCard from "./OrderCard";
import "../css/CheckoutPage.css";
import "../css/OrderTracking.css";

export default function OrdersPage() {
    const userId = useAppSelector(state => state.auth.user?.id);
    return <OrderList key={userId ?? "guest"} userId={userId} />;
}

function OrderList({ userId }: { userId?: number }) {
    const { orders, currentId, error, retry } = useOrders(userId);
    const hasCart = useAppSelector(state => state.cart.items.length > 0);
    const current = orders?.find(row => row.orderId === currentId);
    const entries = orders?.map((order, index, list) => ({ order, number: list.length - index }));
    if (entries && current) {
        const index = entries.findIndex(entry => entry.order.orderId === currentId);
        if (index > 0) entries.unshift(...entries.splice(index, 1));
    }
    return <main className="checkout">
        <div className="checkout-inner">
            <div className="orders-heading">
                <h1>Đơn hàng của tôi</h1>
                <Link className="orders-continue" to={hasCart ? "moi" : "/san-pham"}>
                    {hasCart ? "Thanh toán tiếp" : "Tiếp tục mua sắm"}
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                            d="M4 12h16m-7-7 7 7-7 7"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </Link>
            </div>
            {current?.payment === "vnpay" && current.status === "processed" &&
                <p role="status">Thanh toán VNPAY thành công. Đơn hàng đã được xác nhận.</p>}
            {current && current.payment !== "vnpay" && <p role="status">Đặt hàng thành công.</p>}
            {error && <p role="alert">{error} <button onClick={retry}>Thử lại</button></p>}
            {!orders && !error && <p>Đang tải đơn hàng…</p>}
            {orders?.length === 0 && !error && <p>Anh/chị chưa có đơn hàng.</p>}
            {entries?.map(entry => <OrderCard key={entry.order.orderId} {...entry} />)}
        </div>
    </main>;
}
