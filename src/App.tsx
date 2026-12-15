import "./App.css";
import { Routes, Route,useLocation } from "react-router-dom";

import OrdersPage from "./pages/checkout/OrdersPage";
import CheckoutPage from "./pages/checkout/CheckoutPage";
import Header from "./components/Header";
import Footer from "./components/Footer";
import AboutPage from "./pages/AboutPage";
import HomePage from "./pages/HomePage.tsx";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ProductListPage from "./pages/ProductListPage";
import PolicyPage from "./pages/PolicyPage";
import ShippingPaymentPage from "./pages/ShippingPaymentPage";
import ContactPage from "./pages/contact/ContactPage.tsx";
import BlogPage from "./pages/Blog/BlogPage.tsx";
import ProductDetailPage from "./pages/product/ProductDetailPage.tsx";
import BlogDetailPage from "./pages/Blog/BlogDetailPage.tsx";
import NotFoundPage from "./pages/NotFoundPage";
import CartPage from "./pages/cart/CartPage.tsx";
import WishlistPage from "./pages/whistlist/WishlistPage.tsx";
import ProfilePage from "./pages/profile/ProfilePage.tsx";
import { useEffect } from "react";
function ScrollToTop() {
    const { pathname } = useLocation();

    useEffect(() => {
        window.scrollTo({ top: 0 });
    }, [pathname]);

    return null;
}
function App() {
    return (
        <div className="app">
            <ScrollToTop />
            <Header />

            <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/gioi-thieu" element={<AboutPage />} />
                <Route path="/tai-khoan" element={<LoginPage />} />
                <Route path="/dang-ky" element={<RegisterPage />} />
                <Route path="/quen-mat-khau" element={<ForgotPasswordPage />} />
                <Route path="/san-pham" element={<ProductListPage />} />
                <Route path="/san-pham/:id" element={<ProductDetailPage />} />
                <Route path="/lien-he" element={<ContactPage />} />
                <Route path="/chinh-sach" element={<PolicyPage />} />
                <Route path="/van-chuyen-thanh-toan" element={<ShippingPaymentPage />} />
                <Route path="/blog" element={<BlogPage />} />
                <Route path="/blog/:id" element={<BlogDetailPage/>} />
                <Route path="/chinh-sach/:policyId" element={<PolicyPage/>} />
                <Route path="/yeu-thich" element={<WishlistPage />} />
                <Route path="/gio-hang" element={<CartPage />} />
                <Route path="/thanh-toan" element={<OrdersPage />} />
                <Route path="/thanh-toan/moi" element={<CheckoutPage />} />
                <Route path="/ho-so" element={<ProfilePage />} />
                <Route path="*" element={<NotFoundPage />} />
            </Routes>

            <Footer />
        </div>
    );
}

export default App;