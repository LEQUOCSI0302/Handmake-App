import "./css/header.css";
import { Link, NavLink } from "react-router-dom";
import useScroll from "./useScroll";
import HeaderSearch from "./HeaderSearch";

export default function Header() {
    const daCuon = useScroll(30);

    return (
        <header className={`header${daCuon ? " header-scrolled" : ""}`}>
            <div className="header-container">
                {/* Logo */}
                <Link to="/" className="header-logo">
                    <img src="/images/logo.png" alt="logo-Handmake" />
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
                    <NavLink to="/thanh-toan">Thanh toán</NavLink>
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
                    <Link to="/gio-hang" aria-label="Giỏ hàng">
                        <i
                            className="fa-solid fa-cart-shopping"
                            aria-hidden="true"
                        />
                    </Link>

                    <Link to="/tai-khoan" aria-label="Tài khoản">
                        <i
                            className="fa-solid fa-user"
                            aria-hidden="true"
                        />
                    </Link>
                </div>
            </div>
        </header>
    );
}