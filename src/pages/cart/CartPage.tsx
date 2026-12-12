import {Link} from "react-router-dom";
import "../css/CartPage.css";
import {useSelector} from "react-redux";
import {type CartItem, removeFromCart, setQuantity} from "../../store/cartSlice.ts";
import {formatPrice} from "../../utils/formatPrice.ts";
import {useAppDispatch} from "../../store/hooks.ts";
function  CartPage(){
    const items = useSelector((state:{cart:{items:CartItem[]}}) => state.cart.items);
    const total = items.reduce((sum,i)=> sum+i.product.price *i.quantity,0);
    const dispatch = useAppDispatch();
    if(items.length ==0){
        return(
            <main className="cart-page">
                <h1>Giỏ hàng</h1>
                <p className="cart-empty">Giỏ hàng của bạn đang trống.</p>
                <Link to="/san-pham">Quay lại danh sách sản phẩm</Link>
            </main>
        );
    }
    return(
        <main className="cart-page">
            <h1>Giỏ hàng</h1>
            <ul className="cart-list">
                {items.map((i)=>(
                    <li key={i.product.id} className="cart-item">
                        <Link to={`/san-pham/${i.product.id}`}>
                            <img src={i.product.image} alt={i.product.name} />
                        </Link>
                        <div className ="cart-item-info">
                            <Link to={`/san-pham/${i.product.id}`}>
                                <h3>{i.product.name}</h3>
                            </Link>
                            <p>{formatPrice(i.product.price)}</p>
                        </div>
                        <div className ="cart-item-qty">
                            {i.quantity >= i.product.stock && (
                                <p className="cart-stock-note">
                                    Đã đạt số lượng tối đa còn trong kho ({i.product.stock} sản phẩm).
                                </p>
                            )}
                            <button type = "button" aria-label="Giảm số lượng" onClick={() => dispatch(setQuantity({id: i.product.id, quantity: i.quantity - 1}))}>-</button>
                            <span>{i.quantity}</span>
                            <button type="button" aria-label="Tăng số lượng" disabled={i.quantity >= i.product.stock} onClick={() => dispatch(setQuantity({id: i.product.id,quantity: i.quantity +1}))}>+</button>
                        </div>
                        <button type ="button" className = "cart-item-remove" onClick={() => dispatch(removeFromCart(i.product.id))}>Xóa</button>
                        <span className ="cart-item-total">{formatPrice(i.product.price * i.quantity)}</span>

                    </li>
                ))}
            </ul>
            <p className="cart-total">Tổng cộng: <strong>{formatPrice(total)}</strong></p>
            <div className="cart-actions">
                <Link to="/san-pham" className="cart-continue-btn" onClick={() => window.scrollTo({ top: 0 })}>
                    Tiếp tục mua sắm
                </Link>
                <Link to="/thanh-toan/moi" className="cart-checkout-btn">Tiến hành thanh toán</Link>
            </div>
        </main>
    )
}
export default CartPage;