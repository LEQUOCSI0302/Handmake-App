import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { Product } from "../types/product";
export const CART_STORAGE_KEY = "handmake-key";

export interface CartItem {
    product: Product;
    quantity: number;
}

function loadCart(): CartItem[]{
    try{
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as CartItem[])  : [];
    }catch(error){
        return [];
    }
}

const cartSlice = createSlice({
    name: "cart",
    initialState: { items: loadCart() },
    reducers: {
        addToCart: (state, action: PayloadAction<Product>) => {
            const found = state.items.find((i) => i.product.id === action.payload.id);
            if(found){
                if(found.quantity < action.payload.stock) {
                    found.quantity += 1;
                }
            }else if(action.payload.stock > 0){
                state.items.push({ product: action.payload, quantity: 1 });
            }
        },
        consumeOrder: (state, action: PayloadAction<{ id: number; quantity: number }[]>) => {
            for (const line of action.payload) {
                const current = state.items.find(item => item.product.id === line.id);
                if (current) current.quantity -= line.quantity;
            }
            state.items = state.items.filter(item => item.quantity > 0);
        },
        setQuantity: (state, action: PayloadAction<{ id: number,quantity:number }>) => {
            if(action.payload.quantity <= 0){
                state.items= state.items.filter((i) => i.product.id !== action.payload.id);
                return;
            }
            const found = state.items.find((i) => i.product.id === action.payload.id);
            if(found){
                found.quantity = action.payload.quantity;
            }
        },
        removeFromCart: (state, action: PayloadAction<number>) => {
            state.items =  state.items.filter((i) => i.product.id !== action.payload);
        },
        addToCartQuantity: (state, action: PayloadAction<{ product: Product, quantity: number }>) => {
            const { product,quantity } = action.payload;
            const found = state.items.find((i) => i.product.id === product.id);
            if(found){
                found.quantity = Math.min(found.quantity + quantity,product.stock);
            }else{
                state.items.push({ product, quantity: Math.min(quantity, product.stock) });
            }
        }
    }
});

export const {addToCart,setQuantity,removeFromCart,addToCartQuantity,consumeOrder } = cartSlice.actions;
export default cartSlice.reducer;