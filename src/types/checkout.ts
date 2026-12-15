export interface Field {
    id: string;
    label: string;
    type: string;
    placeholder: string;
    halfWidth?: boolean;
    autoComplete?: string;
    numericKeyboard?: boolean;
    maxLength?: number;
}

// Phương thức thanh toán
export interface PaymentMethod {
    id: string;
    label: string;
    showCardFields: boolean;
}

// Cấu hình biểu mẫu thanh toán
export interface Config {
    shippingFields: Field[];
    paymentMethods: PaymentMethod[];
    cardFields: Field[];
}

// Dữ liệu người dùng nhập
export type Values = Record<string, string>;

// Sản phẩm trong đơn hàng
export interface OrderItem {
    id: number;
    name: string;
    quantity: number;
    subtotal: number;
}

// Thông tin đơn hàng
export interface CheckoutOrder {
    voucherCode?: string;
    discount?: number;
    orderId: string;
    createdAt: string;
    status: string;
    payment?: string;
    paymentUrl?: string;
    receiverName?: string;
    total: number;
    items: OrderItem[];
}