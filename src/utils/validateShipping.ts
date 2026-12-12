import type { Values } from "../types/checkout";

export function validateShipping(values: Values): Values {
    const errors: Values = {};
    if (!values.name?.trim()) errors.name = "Vui lòng nhập họ tên người nhận.";
    if (!/^\+?\d{9,15}$/.test((values.phone ?? "").replace(/[\s().-]/g, ""))) {
        errors.phone = "Vui lòng nhập số điện thoại hợp lệ.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email?.trim() ?? "")) {
        errors.email = "Vui lòng nhập email hợp lệ, ví dụ an@example.com.";
    }
    if (!values.address?.trim()) errors.address = "Vui lòng nhập địa chỉ nhận hàng.";
    return errors;
}
