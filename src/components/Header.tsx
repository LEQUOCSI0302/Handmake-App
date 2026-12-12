import "./css/header.css";
import { Link, NavLink } from "react-router-dom";
import useScroll from "./useScroll";
import HeaderSearch from "./HeaderSearch";
import {useAppSelector} from "../store/hooks";

export default function Header() {
    const daCuon = useScroll(30);
    const user = useAppSelector((state) => state.auth.user);
    const soLuongGio = useAppSelector((state) =>
        state.cart.items.reduce((tong, item) => tong + item.quantity, 0)
    );
    return (
        <header className={`header${daCuon ? " header-scrolled" : ""}`}>
            <div className="header-container">
                {/* Logo */}
                <Link to="/" className="header-logo">
                    <img src="/images/logo.jpg" alt="logo-Handmake" />
                </Link>

                {/* Menu */}
                <nav className="header-menu">
                    <NavLink to="/" end>
                        Trang chủ
                    </NavLink>

                    <NavLink to="/gioi-thieu">
                        Giới thiệu
                    </NavLink>

                    <NavLink to="/san-pham">
                        Sản phẩm
                    </NavLink>

                    <NavLink to="/blog">Blog</NavLink>
                    <NavLink to="/lien-he">Liên hệ</NavLink>
                    <NavLink to="/thanh-toan">Đơn hàng</NavLink>
                </nav>

                <HeaderSearch />

                {/* Nút chức năng */}
                <div className="header-actions">
                    <Link to="/yeu-thich" aria-label="Danh sách yêu thích">
                        <i
                            className="fa-solid fa-heart"
                            aria-hidden="true"
                        />
                    </Link>
                    <Link to="/gio-hang" aria-label="Giỏ hàng" className="header-cart">
                        <i
                            className="fa-solid fa-cart-shopping"
                            aria-hidden="true"
                        />
                        {soLuongGio > 0 && (
                            <span className="cart-badge">{soLuongGio}</span>
                        )}
                    </Link>

                    <Link to={user ? "/ho-so" : "/tai-khoan"} aria-label="Tài khoản">
                        {user?.avatar ? (
                            <img src={user.avatar} alt="Ảnh đại diện" className="header-avatar" />
                        ) : (
                            <i className="fa-solid fa-user" aria-hidden="true" />
                        )}
                    </Link>
                </div>
            </div>
        </header>
    );
}