import {Link} from "react-router-dom";
import "../css/CartPage.css";
import {useSelector} from "react-redux";
import type {CartItem} from "../../store/cartSlice.ts";
import {formatPrice} from "../../utils/formatPrice.ts";
function  CartPage(){
        const items = useSelector((state:{cart:{items:CartItem[]}}) => state.cart.items);
        const total = items.reduce((sum,i)=> sum+i.product.price *i.quantity,0);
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
                                        <img src={i.product.image} alt={i.product.name}/>
                                        <div className ="cart-item-info">
                                                <h3>{i.product.name}</h3>
                                                <p>{formatPrice(i.product.price)}</p>
                                        </div>
                                        <span className ="cart-item-qty">x {i.quantity}</span>
                                        <span className ="cart-item-total">{formatPrice(i.product.price * i.quantity)}</span>
                                </li>
                           ))}
                   </ul>
                   <p className="cart-total">Tổng cộng: <strong>{formatPrice(total)}</strong></p>
                   <Link to="/san-pham">Tiếp tục mua sắm</Link>
           </main>
       )
}
export default CartPage;