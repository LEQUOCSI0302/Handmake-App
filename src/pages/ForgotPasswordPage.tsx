import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { resetPassword, verifyAccount } from "../services/authService";
import "./css/LoginPage.css";
import "./css/ForgotPasswordPage.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>_\-+=]/;
const PHONE_REGEX = /^0\d{9}$/;

export default function ForgotPasswordPage() {
    const [buoc, setBuoc] = useState(1);
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [matKhauMoi, setMatKhauMoi] = useState("");
    const [nhapLai, setNhapLai] = useState("");
    const [hienMatKhau, setHienMatKhau] = useState(false);
    const [loiEmail, setLoiEmail] = useState("");
    const [loiPhone, setLoiPhone] = useState("");
    const [loiMatKhau, setLoiMatKhau] = useState("");
    const [loiNhapLai, setLoiNhapLai] = useState("");
    const [loiChung, setLoiChung] = useState("");
    const [dangGui, setDangGui] = useState(false);
    const [thanhCong, setThanhCong] = useState(false);

    function kiemTraBuoc1(): boolean {
        let hopLe = true;

        if (email.trim() === "") {
            setLoiEmail("Vui lòng nhập email.");
            hopLe = false;
        } else if (!EMAIL_REGEX.test(email.trim())) {
            setLoiEmail("Email không đúng định dạng.");
            hopLe = false;
        } else {
            setLoiEmail("");
        }

        if (phone.trim() === "") {
            setLoiPhone("Vui lòng nhập số điện thoại.");
            hopLe = false;
        } else if (!PHONE_REGEX.test(phone.trim())) {
            setLoiPhone("Số điện thoại gồm 10 số và bắt đầu bằng 0.");
            hopLe = false;
        } else {
            setLoiPhone("");
        }

        return hopLe;
    }

    function kiemTraBuoc2(): boolean {
        let hopLe = true;

        if (matKhauMoi === "") {
            setLoiMatKhau("Vui lòng nhập mật khẩu mới.");
            hopLe = false;
        } else if (matKhauMoi.length < 8) {
            setLoiMatKhau("Mật khẩu phải có ít nhất 8 ký tự.");
            hopLe = false;
        } else if (!SPECIAL_CHAR_REGEX.test(matKhauMoi)) {
            setLoiMatKhau("Mật khẩu phải có ít nhất 1 ký tự đặc biệt (vd: ! @ # $ %).");
            hopLe = false;
        } else {
            setLoiMatKhau("");
        }

        if (nhapLai === "") {
            setLoiNhapLai("Vui lòng nhập lại mật khẩu mới.");
            hopLe = false;
        } else if (nhapLai !== matKhauMoi) {
            setLoiNhapLai("Mật khẩu nhập lại không khớp.");
            hopLe = false;
        } else {
            setLoiNhapLai("");
        }

        return hopLe;
    }

    async function xuLyXacMinh(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoiChung("");

        if (!kiemTraBuoc1()) {
            return;
        }

        setDangGui(true);
        try {
            await verifyAccount(email, phone);
            setBuoc(2);
        } catch (error) {
            setLoiChung(error instanceof Error ? error.message : "Không xác minh được tài khoản.");
        } finally {
            setDangGui(false);
        }
    }

    async function xuLyDatLai(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoiChung("");

        if (!kiemTraBuoc2()) {
            return;
        }

        setDangGui(true);
        try {
            await resetPassword(email, matKhauMoi);
            setThanhCong(true);
        } catch (error) {
            setLoiChung(error instanceof Error ? error.message : "Không đặt lại được mật khẩu.");
        } finally {
            setDangGui(false);
        }
    }

    function quayLai() {
        setBuoc(1);
        setMatKhauMoi("");
        setNhapLai("");
        setLoiMatKhau("");
        setLoiNhapLai("");
        setLoiChung("");
    }

    if (thanhCong) {
        return (
            <main className="login-page">
                <div className="login-welcome">
                    <i className="fa-solid fa-circle-check" aria-hidden="true"></i>
                    <h1>Đổi mật khẩu thành công</h1>
                    <p>Bạn có thể đăng nhập bằng mật khẩu mới.</p>
                    <div className="login-welcome-actions">
                        <Link to="/tai-khoan" className="login-button">
                            Đăng nhập ngay
                        </Link>
                        <Link to="/" className="login-button-outline forgot-link-button">
                            Về trang chủ
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="login-page">
            <div className="login-card">
                <div className="login-side">
                    <i className="fa-solid fa-key login-side-icon" aria-hidden="true"></i>
                    <h2>Quên mật khẩu?</h2>
                    <p>
                        Đừng lo, chỉ cần xác minh email và số điện thoại đã đăng ký là bạn có
                        thể đặt lại mật khẩu mới.
                    </p>
                </div>

                {buoc === 1 ? (
                    <form className="login-form" onSubmit={xuLyXacMinh} noValidate>
                        <p className="forgot-step">Bước 1/2</p>
                        <h1>Quên mật khẩu</h1>
                        <p className="login-subtitle">Nhập email và số điện thoại của tài khoản.</p>

                        {loiChung && <p className="login-error-box">{loiChung}</p>}

                        <label htmlFor="email">Email</label>
                        <input
                            id="email"
                            type="email"
                            className={loiEmail ? "login-input input-error" : "login-input"}
                            placeholder="vidu@gmail.com"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                        {loiEmail && <p className="login-field-error">{loiEmail}</p>}

                        <label htmlFor="phone">Số điện thoại</label>
                        <input
                            id="phone"
                            type="tel"
                            className={loiPhone ? "login-input input-error" : "login-input"}
                            placeholder="0901234567"
                            autoComplete="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                        />
                        {loiPhone && <p className="login-field-error">{loiPhone}</p>}

                        <button type="submit" className="login-button forgot-submit" disabled={dangGui}>
                            {dangGui ? "Đang kiểm tra..." : "Tiếp tục"}
                        </button>

                        <p className="login-register">
                            Nhớ mật khẩu rồi? <Link to="/tai-khoan">Đăng nhập</Link>
                        </p>
                    </form>
                ) : (
                    <form className="login-form" onSubmit={xuLyDatLai} noValidate>
                        <p className="forgot-step">Bước 2/2</p>
                        <h1>Đặt mật khẩu mới</h1>
                        <p className="login-subtitle">
                            Tài khoản: <b>{email.trim()}</b>
                        </p>

                        {loiChung && <p className="login-error-box">{loiChung}</p>}

                        <label htmlFor="new-password">Mật khẩu mới</label>
                        <div className="password-box">
                            <input
                                id="new-password"
                                type={hienMatKhau ? "text" : "password"}
                                className={loiMatKhau ? "login-input input-error" : "login-input"}
                                placeholder="Ít nhất 8 ký tự, có ký tự đặc biệt"
                                autoComplete="new-password"
                                value={matKhauMoi}
                                onChange={(e) => setMatKhauMoi(e.target.value)}
                            />
                            <button
                                type="button"
                                className="password-toggle"
                                onClick={() => setHienMatKhau(!hienMatKhau)}
                                aria-label={hienMatKhau ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                            >
                                <i
                                    className={hienMatKhau ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"}
                                    aria-hidden="true"
                                ></i>
                            </button>
                        </div>
                        {loiMatKhau && <p className="login-field-error">{loiMatKhau}</p>}

                        <label htmlFor="confirm-password">Nhập lại mật khẩu mới</label>
                        <input
                            id="confirm-password"
                            type={hienMatKhau ? "text" : "password"}
                            className={loiNhapLai ? "login-input input-error" : "login-input"}
                            placeholder="Nhập lại mật khẩu ở trên"
                            autoComplete="new-password"
                            value={nhapLai}
                            onChange={(e) => setNhapLai(e.target.value)}
                        />
                        {loiNhapLai && <p className="login-field-error">{loiNhapLai}</p>}

                        <button type="submit" className="login-button forgot-submit" disabled={dangGui}>
                            {dangGui ? "Đang lưu..." : "Đặt lại mật khẩu"}
                        </button>

                        <button type="button" className="forgot-back" onClick={quayLai}>
                            <i className="fa-solid fa-arrow-left" aria-hidden="true"></i> Quay lại
                        </button>
                    </form>
                )}
            </div>
        </main>
    );
}
