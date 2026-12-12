export function blogRequest(path: "/posts" | "/comments", options: RequestInit = {}) {
    const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "");
    if (!baseUrl) throw new Error("Thiếu VITE_API_BASE_URL trong .env.");

    return fetch(baseUrl + path, {
        ...options,
        cache: "no-store",
        signal: options.signal ?? AbortSignal.timeout(5000)
    });
}
