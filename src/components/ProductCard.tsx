import { useState } from "react";
import { Link } from "react-router-dom";
import type { Product } from "../types/product";
import { useAppDispatch,useAppSelector } from "../store/hooks";
import { addToCart } from "../store/cartSlice";
import { formatPrice } from "../utils/formatPrice";
import "./css/productCard.css";
import {useSelector} from "react-redux";
import {toggleFavorite} from "../store/wishlistSlice.ts";

const NO_IMAGE = "https://placehold.co/400x400/e7decf/81614a?text=Handmake";

type ProductCardProps = {
    product: Product;
};

export default function ProductCard({ product }: ProductCardProps) {
    const dispatch = useAppDispatch();
    const [daThem, setDaThem] = useState(false);
    const quantityInCart = useAppSelector((state) => state.cart.items.find((i) => i.product.id ===  product.id)?.quantity ?? 0);
    const [isBlock, setIsBlock] = useState(false);
    const isFavorite = useAppSelector((state) => state.wishlist.items.some((p) => p.id === product.id));
    let giamGia = 0;
    if (product.oldPrice) {
        giamGia = Math.round((1 - product.price / product.oldPrice) * 100);
    }

    function themVaoGio() {
        if(quantityInCart >= product.stock){
            setIsBlock(true);
            setTimeout(() => setIsBlock(false), 1500);
            return;
        }
        dispatch(addToCart(product));
        setDaThem(true);
        setTimeout(() => setDaThem(false), 1500);
    }

    return (
        <div className="product-card">
            <Link to={`/san-pham/${product.id}`} className="product-card-image">
                <img
                    src={product.image}
                    alt={product.name}
                    onError={(e) => {

                        if (e.currentTarget.src !== NO_IMAGE) {
                            e.currentTarget.src = NO_IMAGE;
                        }
                    }}
                />
                {giamGia > 0 && <span className="product-card-sale">-{giamGia}%</span>}
            </Link>

            <div className="product-card-body">
                <p className="product-card-category">{product.category}</p>

                <Link to={`/san-pham/${product.id}`} className="product-card-name">
                    {product.name}
                </Link>

                <p className="product-card-rating">
                    <i className="fa-solid fa-star" aria-hidden="true"></i> {product.rating}
                </p>
                <div className="product-card-bottom">
                    <div>
                        <span className="product-card-price">
                            {formatPrice(product.price)}
                        </span>
                        {product.oldPrice ? (
                            <span className="product-card-old-price">
                                {formatPrice(product.oldPrice)}
                            </span>
                        ) : null}
                    </div>

                    <div className="product-card-actions">
                        <button
                            type="button"
                            className={isFavorite ? "product-card-cart is-favorite" : "product-card-cart"}
                            onClick={() => dispatch(toggleFavorite(product))}
                            aria-label={isFavorite ? "Bỏ khỏi danh sách yêu thích" : "Thêm vào danh sách yêu thích"}
                            title={isFavorite ? "Bỏ yêu thích" : "Yêu thích"}
                        >
                            <i className={isFavorite ? "fa-solid fa-heart" : "fa-regular fa-heart"} aria-hidden="true"></i>
                        </button>

                        <button
                            type="button"
                            className={isBlock ? "product-card-cart is-block" : "product-card-cart"}
                            onClick={themVaoGio}
                            aria-label={isBlock ? "Đã đạt số lượng tối đa trong kho" : "Thêm vào giỏ hàng"}
                            title={isBlock ? "Đã đạt số lượng tối đa trong kho" : "Thêm vào giỏ hàng"}
                        >
                            <i
                                className={isBlock ? "fa-solid fa-xmark" : daThem ? "fa-solid fa-check" : "fa-solid fa-cart-plus"}
                                aria-hidden="true"
                            ></i>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
