import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { Product } from "../types/product";
export const WISHLIST_STORAGE_KEY = "handmake-wishlist";

function loadWishlist(): Product[] {
    try {
        const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as Product[]) : [];
    } catch (error) {
        return [];
    }
}

const wishlistSlice = createSlice({
    name: "wishlist",
    initialState: { items: loadWishlist() },
    reducers: {
        toggleFavorite: (state, action: PayloadAction<Product>) => {
            const found = state.items.find((p) => p.id === action.payload.id);
            if (found) {
                state.items = state.items.filter((p) => p.id !== action.payload.id);
            } else {
                state.items.push(action.payload);
            }
        },
        removeFavorite: (state, action: PayloadAction<number>) => {
            state.items = state.items.filter((p) => p.id !== action.payload);
        },
    },
});

export const { toggleFavorite, removeFavorite } = wishlistSlice.actions;
export default wishlistSlice.reducer;