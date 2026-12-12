import { useEffect, useState } from "react";
import { checkoutApi } from "../services/checkoutService";
import type { Config } from "../types/checkout";
import defaultForm from "../../mock/checkout-form.json";

export function useCheckoutForm() {
    const [config, setConfig] = useState<Config>(defaultForm);
    const [connectionError, setConnectionError] = useState("");
    const [attempt, setAttempt] = useState(0);
    const [payment, setPayment] = useState("cash");

    useEffect(() => {
        let active = true;
        setConnectionError("");
        checkoutApi<Config>("form")
            .then(result => {
                if (!Array.isArray(result?.shippingFields) || !Array.isArray(result.paymentMethods) || !Array.isArray(result.cardFields)) {
                    throw new Error("API trả cấu hình sai định dạng.");
                }
                if (active) {
                    setConfig(result);
                    setPayment(current => result.paymentMethods.some(option => option.id === current) ? current : result.paymentMethods[0]?.id ?? "");
                }
            })
            .catch(err => {
                if (active) setConnectionError(err instanceof Error ? err.message : "Không kết nối được API thanh toán.");
            });

        return () => { active = false; };
    }, [attempt]);

    function reloadForm() {
        setAttempt(value => value + 1);
    }

    return { config, connectionError, payment, setPayment, reloadForm };
}
