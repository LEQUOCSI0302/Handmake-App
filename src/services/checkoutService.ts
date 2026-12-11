export interface CheckoutOrder {
    orderId: string;
    createdAt: string;
    status: string;
    payment?: string;
    paymentUrl?: string;
    total: number;
    items: { id: number; name: string; quantity: number; subtotal: number }[];
}

export async function checkoutApi<T>(path: string, body?: object, historyToken?: string): Promise<T> {
    const endpoint = import.meta.env.BASE_URL + "api/checkout/" + path;
    const options: RequestInit = {
        method: body ? "POST" : "GET",
        headers: {
            Accept: "application/json",
            ...(body && { "Content-Type": "application/json" }),
            ...(historyToken && { "X-Order-History": historyToken })
        },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store"
    };
    let response = await fetch(endpoint, options);
    const localSite = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
    const missingRoute = response.status === 404 || (response.ok && response.headers.get("content-type")?.includes("text/html"));
    if (localSite && missingRoute) {
        try {
            response = await fetch("http://127.0.0.1:3101/api/checkout/" + path, options);
        } catch {
            throw new Error("API checkout chưa kết nối được. Mở terminal tại Handmake-App và chạy npm run checkout:api.");
        }
    }
    let result;
    try {
        result = await response.json();
    } catch {
        throw new Error(`API ${path} trả HTTP ${response.status} nhưng không đọc được JSON.`);
    }
    if (!response.ok) throw new Error(result.message || "API thanh toán gặp lỗi.");
    return result;
}

export function orderHistoryToken(userId?: number): string {
    const key = "handmake-order-history:" + (userId ?? "guest");
    const saved = localStorage.getItem(key);
    if (saved && /^[a-f0-9]{64}$/.test(saved)) return saved;
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(key, token);
    return token;
}
