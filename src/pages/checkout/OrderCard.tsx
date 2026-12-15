import { useState } from "react";
import type { CheckoutOrder } from "../../types/checkout";
import { useAppSelector } from "../../store/hooks";
import { formatPrice } from "../../utils/formatPrice";

const methods: Record<string, string> = {
    cash: "Tiền mặt khi nhận hàng",
    transfer: "Chuyển khoản ngân hàng",
    vnpay: "VNPAY Sandbox"
};
const statuses: Record<string, string> = {
    pending_payment: "Chờ thanh toán",
    pending_processing: "Đã nhận đơn",
    payment_cancelled: "Đã hủy thanh toán",
    payment_failed: "Thanh toán thất bại",
    processed: "Đã xác nhận đơn",
    shipping: "Đang giao hàng",
    delivered: "Đã giao hàng",
    cancelled: "Đã hủy đơn"
};

export default function OrderCard({ order, number }: { order: CheckoutOrder; number: number }) {
    const [expanded, setExpanded] = useState(false);
    const tenNguoiGui = useAppSelector((state) => state.auth.user?.name);
    const trackingId = "tracking-" + order.orderId;
    const paid = order.payment === "vnpay" && order.status === "processed";
    return <article className="checkout-panel checkout-summary order-record">
        <div className="checkout-summary-heading">
            <h2>Đơn hàng {number}</h2>
            <button
                type="button"
                className="track-order"
                aria-expanded={expanded}
                aria-controls={trackingId}
                onClick={() => setExpanded(value => !value)}
            >
                {expanded ? "Ẩn chi tiết" : "Theo dõi đơn hàng"}
            </button>
        </div>
        <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString("vi-VN")}</time>
        {paid && <p className="payment-done">VNPAY · Đã thanh toán</p>}
        {order.status.startsWith("payment_") && <p role="alert">{statuses[order.status]}</p>}
        {order.status === "pending_payment" && <p>Chưa ghi nhận thanh toán</p>}
        <div id={trackingId} hidden={!expanded} className="order-tracking">
            <p><b>Mã đơn</b> {order.orderId}</p>
            {order.payment === "vnpay" && tenNguoiGui && <p><b>Người gửi</b> {tenNguoiGui}</p>}
            {order.receiverName && <p><b>Người nhận</b> {order.receiverName}</p>}
            <p><b>Thanh toán</b> {methods[order.payment ?? ""] ?? order.payment ?? "Chưa có thông tin"}</p>
            <p><b>Tình trạng</b> {statuses[order.status] ?? order.status}</p>
        </div>
        <ul>
            {order.items.map(item => <li key={item.id}>
                <span>{item.quantity} ×</span>
                <strong>{item.name}</strong>
                <span>{formatPrice(item.subtotal)}</span>
            </li>)}
        </ul>
        {order.voucherCode && order.discount && (
            <p>Giảm giá ({order.voucherCode}) −{formatPrice(order.discount)}</p>
        )}
        <div className="checkout-total">
            <strong>Tổng tiền</strong>
            <strong>{formatPrice(order.total)}</strong>
        </div>
    </article>;
}
