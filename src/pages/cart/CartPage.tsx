import {Link} from "react-router-dom";
import "../css/CartPage.css";
function  CartPage(){
        return(
            <main className="cart-page">
                <h1>Giỏ hàng</h1>
                <p className="cart-empty">Giỏ hàng của bạn đang trống.</p>
                <Link to="/san-pham">Quay lại danh sách sản phẩm</Link>
            </main>
        );
}
export default CartPage;