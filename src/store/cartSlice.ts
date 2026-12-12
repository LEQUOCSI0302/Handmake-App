import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { Product } from "../types/product";
import type { RootState } from "./store";

export const CART_STORAGE_KEY = "handmake-key";

// Thông tin sản phẩm trong giỏ hàng
export interface CartItem {
    product: Product;
    quantity: number;
}

// Thông tin số lượng sản phẩm
interface QuantityPayload {
    id: number;
    quantity: number;
}

// Lấy giỏ hàng từ localStorage
function loadCart(): CartItem[] {
    try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

// Khởi tạo Redux Slice
const cartSlice = createSlice({
    name: "cart",

    initialState: {
        items: loadCart()
    },

    reducers: {
        // Thêm sản phẩm vào giỏ hàng
        addToCart: (state, action: PayloadAction<Product>) => {
            const product = action.payload;

            const found = state.items.find(
                item => item.product.id === product.id
            );

            if (found) {
                if (found.quantity < product.stock) {
                    found.quantity += 1;
                }
            } else if (product.stock > 0) {
                state.items.push({
                    product,
                    quantity: 1
                });
            }
        },

        // Thêm sản phẩm theo số lượng đã chọn
        addToCartQuantity: (state, action: PayloadAction<CartItem>) => {
            const { product, quantity } = action.payload;

            if (quantity <= 0 || product.stock <= 0) return;

            const found = state.items.find(
                item => item.product.id === product.id
            );

            if (found) {
                found.quantity = Math.min(
                    found.quantity + quantity,
                    product.stock
                );
            } else {
                state.items.push({
                    product,
                    quantity: Math.min(quantity, product.stock)
                });
            }
        },

        // Cập nhật số lượng sản phẩm
        setQuantity: (state, action: PayloadAction<QuantityPayload>) => {
            const { id, quantity } = action.payload;

            if (quantity <= 0) {
                state.items = state.items.filter(
                    item => item.product.id !== id
                );
                return;
            }

            const found = state.items.find(
                item => item.product.id === id
            );

            if (found) {
                found.quantity = Math.min(
                    quantity,
                    found.product.stock
                );
            }
        },

        // Xóa sản phẩm khỏi giỏ hàng
        removeFromCart: (state, action: PayloadAction<number>) => {
            const id = action.payload;

            state.items = state.items.filter(
                item => item.product.id !== id
            );
        },

        // Trừ sản phẩm đã đặt hàng thành công
        consumeOrder: (state, action: PayloadAction<QuantityPayload[]>) => {
            for (const line of action.payload) {
                const found = state.items.find(
                    item => item.product.id === line.id
                );

                if (found) {
                    found.quantity -= line.quantity;
                }
            }

            state.items = state.items.filter(
                item => item.quantity > 0
            );
        }
    }
});

// Tính tổng tiền giỏ hàng
export const selectCartTotal = (state: RootState): number => {
    return state.cart.items.reduce(
        (total, item) => total + item.product.price * item.quantity,
        0
    );
};

// Xuất các action
export const {
    addToCart,
    addToCartQuantity,
    setQuantity,
    removeFromCart,
    consumeOrder
} = cartSlice.actions;

// Xuất reducer
export default cartSlice.reducer;