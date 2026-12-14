import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { checkoutApi, orderHistoryToken } from "../services/checkoutService";
import { consumeOrder } from "../store/cartSlice";
import { useAppDispatch } from "../store/hooks";
import type { CheckoutOrder } from "../types/checkout";

// Giao dịch VNPAY chưa hoàn tất chỉ dùng để đối soát, không tính vào lịch sử.
function visibleOrders(rows: CheckoutOrder[]) {
    return rows.filter(order => {
        if (order.payment !== "vnpay") return true;
        return ["processed", "shipping", "delivered", "cancelled"].includes(order.status);
    });
}

function readPaymentReturn(search: string, hash: string) {
    const fragment = hash?.slice(1) ?? "";
    const query = new URLSearchParams(search);
    const fragmentParams = new URLSearchParams(fragment.slice(fragment.indexOf("?") + 1));
    const params = query.has("vnp_TxnRef") ? query : fragmentParams;
    const returnedId = params.get("vnp_TxnRef");
    const signedSearch = returnedId && params.get("vnp_SecureHash") ? params.toString() : "";
    return { returnedId, signedSearch };
}

// Chỉ trừ sản phẩm một lần, sau khi máy chủ xác minh giao dịch.
function syncCart(
    rows: CheckoutOrder[],
    token: string,
    latestId: string | null,
    returnedId: string | null,
    dispatch: ReturnType<typeof useAppDispatch>
) {
    let waiting = false;
    for (const row of rows) {
        if (row.payment !== "vnpay") continue;
        const key = "handmake-vnpay:" + row.orderId;
        const startedHere = localStorage.getItem(key) === token;
        if (row.status === "pending_payment") {
            if (startedHere || row.orderId === returnedId) waiting = true;
        } else if (startedHere) {
            if (row.status === "processed") {
                dispatch(consumeOrder(row.items));

                const purchased = JSON.parse(localStorage.getItem("handmake-purchased") ?? "[]");
                row.items.forEach((item) => {
                    if (!purchased.includes(item.id)) {
                        purchased.push(item.id);
                    }
                });
                localStorage.setItem("handmake-purchased", JSON.stringify(purchased));
            }
            localStorage.removeItem(key);
            if (row.orderId === latestId) sessionStorage.removeItem("handmake-vnpay-latest");
        }
    }
    return waiting;
}

export function useOrders(userId?: number) {
    const [orders, setOrders] = useState<CheckoutOrder[]>();
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);
    const dispatch = useAppDispatch();
    const checked = useRef(new Set<string>());
    const { search, hash, state } = useLocation();
    const { returnedId, signedSearch } = readPaymentReturn(search, hash);
    const [recoveredId, setRecoveredId] = useState<string>();
    const placedId = state?.owner === (userId ?? "guest") ? state.confirmedOrder?.orderId : undefined;

    useEffect(() => {
        let active = true;
        let timer: number | undefined;
        let firstLoad = true;
        let warning = "";

        async function load() {
            try {
                const token = orderHistoryToken(userId);
                if (signedSearch && firstLoad) {
                    firstLoad = false;
                    try {
                        await checkoutApi("vnpay/return", { search: signedSearch }, token);
                    } catch (err) {
                        warning = err instanceof Error ? err.message : "Không đọc được kết quả VNPAY.";
                    }
                }
                if (!active) return;
                const rows = await checkoutApi<CheckoutOrder[]>("orders", undefined, token);
                if (!active) return;
                if (!Array.isArray(rows)) throw new Error("Danh sách đơn hàng sai định dạng.");
                const latestId = sessionStorage.getItem("handmake-vnpay-latest");
                const targetId = returnedId || (latestId && localStorage.getItem("handmake-vnpay:" + latestId) === token
                    ? latestId : null);
                if (targetId && !returnedId) setRecoveredId(targetId);
                const pending = rows.find(row => {
                    if (row.payment !== "vnpay" || row.status !== "pending_payment") return false;
                    if (targetId) return row.orderId === targetId;
                    return localStorage.getItem("handmake-vnpay:" + row.orderId) === token;
                });

                if (pending && !checked.current.has(pending.orderId)) {
                    checked.current.add(pending.orderId);
                    if (!returnedId) setRecoveredId(pending.orderId);
                    setOrders(visibleOrders(rows));
                    setError("");
                    try {
                        const receipt = await checkoutApi<{ status: string }>(
                            "vnpay/check?id=" + encodeURIComponent(pending.orderId), {}, token
                        );
                        if (!active) return;
                        const index = rows.indexOf(pending);
                        rows[index] = { ...pending, status: receipt.status };
                        if (receipt.status === "pending_payment") warning = "VNPAY chưa ghi nhận thanh toán thành công cho đơn này.";
                    } catch (err) {
                        const reason = err instanceof Error ? err.message : "Không tra cứu được giao dịch.";
                        warning = (signedSearch ? "" : "Thiếu chữ ký trả về. ") + reason;
                    }
                    if (!active) return;
                }
                const waiting = syncCart(rows, token, latestId, returnedId, dispatch);
                const returned = rows.find(row => row.orderId === returnedId);
                if (returnedId && !returned) setError("Không tìm thấy đơn. Hãy mở đúng tài khoản và địa chỉ web đã đặt hàng.");
                else if (!returnedId || !pending || !rows.some(row => row.orderId === pending.orderId && row.status === "pending_payment")) setError("");
                else if (warning) setError(warning);
                setOrders(visibleOrders(rows));
                if (waiting && returnedId && returned?.status === "pending_payment") {
                    timer = window.setTimeout(load, 5000);
                }
            } catch (err) {
                if (active) setError(err instanceof Error ? err.message : "Không tải được đơn hàng.");
            }
        }

        void load();
        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [attempt, userId, dispatch, returnedId, signedSearch, placedId]);

    const currentId = returnedId ?? placedId ?? recoveredId;

    function retry() {
        checked.current.clear();
        setAttempt(value => value + 1);
    }

    return { orders, currentId, error, retry };
}
