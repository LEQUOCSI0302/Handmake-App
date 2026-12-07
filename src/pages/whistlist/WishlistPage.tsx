import { Link } from "react-router-dom";
import ProductCard from "../../components/ProductCard";
import { useAppSelector } from "../../store/hooks";
import "../css/WishlistPage.css";

export default function WishlistPage() {
    const items = useAppSelector((state) => state.wishlist.items);

    if (items.length === 0) {
        return (
            <main className="wishlist-page">
                <h1>Danh sách sản phẩm yêu thích</h1>
                <p>Bạn chưa yêu thích sản phẩm nào.</p>
                <Link to="/san-pham">Quay lại danh sách sản phẩm</Link>
            </main>
        );
    }

    return (
        <main className="wishlist-page">
            <h1>Danh sách sản phẩm yêu thích</h1>
            <div className="wishlist-grid">
                {items.map((p) => (
                    <ProductCard key={p.id} product={p} />
                ))}
            </div>
        </main>
    );
}