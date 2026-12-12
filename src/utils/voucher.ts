export interface Voucher {
    title: string;
    code: string;
    type: string;
    category: string | null;
    minOrder: number;
    maxDiscount: number | null;
    value: number;
    expiresAt: string;
}

interface Item {
    category?: string;
    subtotal: number;
}

export function checkVoucher(code: string, vouchers: Voucher[], items: Item[], now = Date.now()) {
    const voucher = vouchers.find(item => item.code === code.trim().toUpperCase());
    if (!voucher) return { discount: 0, error: "Mã giảm giá không tồn tại." };

    const today = new Date(now).toISOString().slice(0, 10);
    if (voucher.expiresAt < today) return { discount: 0, error: "Đã hết hạn" };

    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
    if (subtotal < voucher.minOrder) {
        return { discount: 0, error: `Đơn từ ${voucher.minOrder.toLocaleString("vi-VN")}₫` };
    }

    const eligible = items
        .filter(item => !voucher.category || item.category === voucher.category)
        .reduce((sum, item) => sum + item.subtotal, 0);

    if (!eligible) {
        return { discount: 0, error: `Chỉ áp dụng cho ${voucher.category}` };
    }

    const amount = voucher.type === "percent"
        ? Math.min(Math.floor(eligible * voucher.value / 100), voucher.maxDiscount ?? Infinity)
        : Math.min(voucher.value, eligible);

    return {
        discount: amount,
        error: ""
    };
}

// Dùng cùng một API cho danh sách trên web và bước tính tiền ở máy chủ.
export async function fetchVouchers(baseUrl: string): Promise<Voucher[]> {
    if (!baseUrl) throw new Error("Thiếu VITE_API_BASE_URL.");
    const url = baseUrl.replace(/\/+$/, "") + "/vouchers";
    const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error(`GET /vouchers trả HTTP ${response.status}.`);

    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.every(v =>
        v && typeof v.code === "string" && v.code.trim() && typeof v.title === "string" &&
        ["percent", "amount"].includes(v.type) &&
        Number.isSafeInteger(v.value) && v.value > 0 &&
        Number.isSafeInteger(v.minOrder) && v.minOrder >= 0 &&
        (v.maxDiscount === null || (Number.isSafeInteger(v.maxDiscount) && v.maxDiscount > 0)) &&
        (v.category === null || typeof v.category === "string") &&
        /^\d{4}-\d{2}-\d{2}$/.test(v.expiresAt) && Number.isFinite(Date.parse(v.expiresAt))
    )) throw new Error("Dữ liệu mã giảm giá không hợp lệ.");
    return data;
}
