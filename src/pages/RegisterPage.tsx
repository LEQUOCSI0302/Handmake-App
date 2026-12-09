import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { loginSuccess } from "../store/authSlice";
import { register } from "../services/authService";
import "./css/LoginPage.css";
import "./css/RegisterPage.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>_\-+=]/;
const PHONE_REGEX = /^0\d{9}$/;

interface LoiForm {
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
    confirm?: string;
    agree?: string;
}

export default function RegisterPage() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const user = useAppSelector((state) => state.auth.user);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [dongY, setDongY] = useState(false);
    const [hienMatKhau, setHienMatKhau] = useState(false);
    const [loi, setLoi] = useState<LoiForm>({});
    const [loiChung, setLoiChung] = useState("");
    const [dangGui, setDangGui] = useState(false);

    function kiemTra(): boolean {
        const loiMoi: LoiForm = {};

        if (name.trim() === "") {
            loiMoi.name = "Vui lòng nhập họ tên.";
        }

        if (email.trim() === "") {
            loiMoi.email = "Vui lòng nhập email.";
        } else if (!EMAIL_REGEX.test(email.trim())) {
            loiMoi.email = "Email không đúng định dạng.";
        }

        if (phone.trim() === "") {
            loiMoi.phone = "Vui lòng nhập số điện thoại.";
        } else if (!PHONE_REGEX.test(phone.trim())) {
            loiMoi.phone = "Số điện thoại gồm 10 số và bắt đầu bằng 0.";
        }

        if (password === "") {
            loiMoi.password = "Vui lòng nhập mật khẩu.";
        } else if (password.length < 8) {
            loiMoi.password = "Mật khẩu phải có ít nhất 8 ký tự.";
        } else if (!SPECIAL_CHAR_REGEX.test(password)) {
            loiMoi.password = "Mật khẩu phải có ít nhất 1 ký tự đặc biệt (vd: ! @ # $ %).";
        }

        if (confirm === "") {
            loiMoi.confirm = "Vui lòng nhập lại mật khẩu.";
        } else if (confirm !== password) {
            loiMoi.confirm = "Mật khẩu nhập lại không khớp.";
        }

        if (!dongY) {
            loiMoi.agree = "Bạn cần đồng ý với điều khoản để đăng ký.";
        }

        setLoi(loiMoi);
        return Object.keys(loiMoi).length === 0;
    }

    async function xuLyDangKy(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoiChung("");

        if (!kiemTra()) {
            return;
        }

        setDangGui(true);
        try {
            const nguoiDung = await register({ name, email, phone, password });
            dispatch(loginSuccess(nguoiDung));
            navigate("/");
        } catch (error) {
            setLoiChung(error instanceof Error ? error.message : "Đăng ký thất bại.");
        } finally {
            setDangGui(false);
        }
    }

    if (user) {
        return (
            <main className="login-page">
                <div className="login-welcome">
                    <i className="fa-solid fa-circle-user" aria-hidden="true"></i>
                    <h1>Bạn đã có tài khoản</h1>
                    <p>Bạn đang đăng nhập bằng email {user.email}.</p>
                    <div className="login-welcome-actions">
                        <Link to="/" className="login-button">
                            Về trang chủ
                        </Link>
                        <Link to="/tai-khoan" className="login-button-outline register-link-button">
                            Xem tài khoản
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
                    <i className="fa-solid fa-tree login-side-icon" aria-hidden="true"></i>
                    <h2>Tham gia cùng Handmake</h2>
                    <p>
                        Tạo tài khoản để lưu sản phẩm yêu thích, theo dõi đơn hàng và nhận
                        ưu đãi dành riêng cho thành viên.
                    </p>
                </div>

                <form className="login-form" onSubmit={xuLyDangKy} noValidate>
                    <h1>Đăng ký</h1>
                    <p className="login-subtitle">Điền thông tin để tạo tài khoản mới.</p>

                    {loiChung && <p className="login-error-box">{loiChung}</p>}

                    <label htmlFor="name">Họ tên</label>
                    <input
                        id="name"
                        type="text"
                        className={loi.name ? "login-input input-error" : "login-input"}
                        placeholder="Nguyễn Văn A"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                    {loi.name && <p className="login-field-error">{loi.name}</p>}

                    <label htmlFor="email">Email</label>
                    <input
                        id="email"
                        type="email"
                        className={loi.email ? "login-input input-error" : "login-input"}
                        placeholder="vidu@gmail.com"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                    {loi.email && <p className="login-field-error">{loi.email}</p>}

                    <label htmlFor="phone">Số điện thoại</label>
                    <input
                        id="phone"
                        type="tel"
                        className={loi.phone ? "login-input input-error" : "login-input"}
                        placeholder="0901234567"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                    />
                    {loi.phone && <p className="login-field-error">{loi.phone}</p>}

                    <label htmlFor="password">Mật khẩu</label>
                    <div className="password-box">
                        <input
                            id="password"
                            type={hienMatKhau ? "text" : "password"}
                            className={loi.password ? "login-input input-error" : "login-input"}
                            placeholder="Ít nhất 8 ký tự, có ký tự đặc biệt"
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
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
                    {loi.password && <p className="login-field-error">{loi.password}</p>}

                    <label htmlFor="confirm">Nhập lại mật khẩu</label>
                    <input
                        id="confirm"
                        type={hienMatKhau ? "text" : "password"}
                        className={loi.confirm ? "login-input input-error" : "login-input"}
                        placeholder="Nhập lại mật khẩu ở trên"
                        autoComplete="new-password"
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                    />
                    {loi.confirm && <p className="login-field-error">{loi.confirm}</p>}

                    <label className="register-agree">
                        <input
                            type="checkbox"
                            checked={dongY}
                            onChange={(e) => setDongY(e.target.checked)}
                        />
                        <span>
                            Tôi đồng ý với <Link to="/chinh-sach">điều khoản và chính sách</Link> của
                            Handmake
                        </span>
                    </label>
                    {loi.agree && <p className="login-field-error">{loi.agree}</p>}

                    <button type="submit" className="login-button register-submit" disabled={dangGui}>
                        {dangGui ? "Đang đăng ký..." : "Đăng ký"}
                    </button>

                    <p className="login-register">
                        Đã có tài khoản? <Link to="/tai-khoan">Đăng nhập</Link>
                    </p>
                </form>
            </div>
        </main>
    );
}
