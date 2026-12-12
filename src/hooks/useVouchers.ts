import { useEffect, useState } from "react";
import { fetchVouchers, type Voucher } from "../utils/voucher";

export function useVouchers() {
    const [vouchers, setVouchers] = useState<Voucher[]>([]);
    const [offline, setOffline] = useState(false);
    const [loading, setLoading] = useState(true);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        let running = false;

        async function load() {
            if (running) return;
            running = true;
            try {
                const list = await fetchVouchers(import.meta.env.VITE_API_BASE_URL);
                if (active) {
                    setVouchers(list);
                    setOffline(false);
                }
            } catch {
                if (active) {
                    setVouchers([]);
                    setOffline(true);
                }
            } finally {
                running = false;
                if (active) setLoading(false);
            }
        }

        void load();
        const timer = window.setInterval(load, 15000);
        window.addEventListener("focus", load);
        return () => {
            active = false;
            window.clearInterval(timer);
            window.removeEventListener("focus", load);
        };
    }, [attempt]);

    function retry() {
        setLoading(true);
        setAttempt(value => value + 1);
    }

    return { vouchers, offline, loading, retry };
}
