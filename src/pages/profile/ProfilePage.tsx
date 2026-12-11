import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { loginSuccess, logout } from "../../store/authSlice";
import { login, resetPassword, updateProfile } from "../../services/authService";
import "../css/ProfilePage.css";

const PHONE_REGEX = /^0\d{9}$/;
const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>_\-+=]/;


export default function ProfilePage() {
    const user = useAppSelector((state) => state.auth.user);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();

    const [name, setName] = useState(user?.name ?? "");
    const [phone, setPhone] = useState(user?.phone ?? "");
    const [avatar, setAvatar] = useState(user?.avatar ?? "");
    const [msg, setMsg] = useState("");
    const [loi, setLoi] = useState("");

    const [matKhauMoi, setMatKhauMoi] = useState("");
    const [xacNhan, setXacNhan] = useState("");
    const [msgMatKhau, setMsgMatKhau] = useState("");
    const [loiMatKhau, setLoiMatKhau] = useState("");
    const [daXacThuc, setDaXacThuc] = useState(false);
    const [matKhauXacThuc, setMatKhauXacThuc] = useState("");
    const [loiXacThuc, setLoiXacThuc] = useState("");
    if (!user) return <Navigate to="/tai-khoan" replace />;

    function chonAnh(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            setLoi("File đã chọn không phải ảnh.");
            return;
        }
        const img = new Image();
        img.onload = () => {
            const size = 256;
            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext("2d")!;
            const side = Math.min(img.width, img.height);
            ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
            setAvatar(canvas.toDataURL("image/jpeg", 0.8));
            URL.revokeObjectURL(img.src);
        };
        img.src = URL.createObjectURL(file);
    }

    function luuThongTin(e: FormEvent) {
        e.preventDefault();
        setMsg("");
        if (!name.trim()) {
            setLoi("Tên người dùng không được để trống.");
            return;
        }
        if (!PHONE_REGEX.test(phone.trim())) {
            setLoi("Số điện thoại phải gồm 10 số và bắt đầu bằng 0.");
            return;
        }
        setLoi("");
        updateProfile(user!.email, name, phone, avatar || undefined);
        dispatch(loginSuccess({ ...user!, name: name.trim(), phone: phone.trim(), avatar: avatar || undefined }));
        setMsg("Đã lưu thông tin.");
    }

    async function doiMatKhau(e: FormEvent) {
        e.preventDefault();
        setMsgMatKhau("");
        if (matKhauMoi.length < 8 || !SPECIAL_CHAR_REGEX.test(matKhauMoi)) {
            setLoiMatKhau("Mật khẩu mới phải có ít nhất 8 ký tự và 1 ký tự đặc biệt.");
            return;
        }
        if (matKhauMoi !== xacNhan) {
            setLoiMatKhau("Xác nhận mật khẩu chưa khớp.");
            return;
        }
        try {
            await resetPassword(user!.email, matKhauMoi);
            setLoiMatKhau("");
            setMatKhauMoi("");
            setXacNhan("");
            setMsgMatKhau("Đã đổi mật khẩu.");
        } catch (err) {
            setLoiMatKhau(err instanceof Error ? err.message : "Đổi mật khẩu thất bại.");
        }
    }
    async function xacThuc(e: FormEvent) {
        e.preventDefault();
        try {
            await login(user!.email, matKhauXacThuc);
            setLoiXacThuc("");
            setMatKhauXacThuc("");
            setDaXacThuc(true);
        } catch {
            setLoiXacThuc("Mật khẩu không đúng.");
        }
    }

    function dangXuat() {
        dispatch(logout());
        navigate("/tai-khoan");
    }

    return (
        <div className="profile-page">
            <aside className="profile-left">
                <label className="profile-avatar-box" title="Bấm để đổi ảnh đại diện">
                    {avatar ? (
                        <img src={avatar} alt="Ảnh đại diện" className="profile-avatar" />
                    ) : (
                        <div className="profile-avatar profile-avatar-empty">{user.name.charAt(0)}</div>
                    )}
                    <span className="profile-avatar-hint">Đổi ảnh</span>
                    <input type="file" accept="image/*" onChange={chonAnh} hidden />
                </label>
                <h2>{user.name}</h2>
                <p className="profile-email">{user.email}</p>
                <button type="button" className="profile-logout" onClick={dangXuat}>
                    Đăng xuất
                </button>
            </aside>

            <section className="profile-right">
                <form className="profile-card" onSubmit={luuThongTin}>
                    <h3>Thông tin cá nhân</h3>
                    <label>
                        Tên người dùng
                        <input value={name} onChange={(e) => setName(e.target.value)} />
                    </label>
                    <label>
                        Gmail
                        <input value={user.email} disabled />
                    </label>
                    <label>
                        Số điện thoại
                        <input value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </label>
                    {loi && <p className="profile-error">{loi}</p>}
                    {msg && <p className="profile-ok">{msg}</p>}
                    <button type="submit" className="profile-save">Lưu thay đổi</button>
                </form>
                {!daXacThuc ? (
                    <form className="profile-card" onSubmit={xacThuc}>
                        <h3>Đổi mật khẩu</h3>
                        <p>Nhập mật khẩu hiện tại để xác thực trước khi đổi.</p>
                        <label>
                            Mật khẩu hiện tại
                            <input
                                type="password"
                                value={matKhauXacThuc}
                                onChange={(e) => setMatKhauXacThuc(e.target.value)}
                            />
                        </label>
                        {loiXacThuc && <p className="profile-error">{loiXacThuc}</p>}
                        <button type="submit" className="profile-save">Xác thực</button>
                    </form>
                ) : (
                    <form className="profile-card" onSubmit={doiMatKhau}>
                        <h3>Đổi mật khẩu</h3>
                        <label>
                            Mật khẩu mới
                            <input type="password" value={matKhauMoi} onChange={(e) => setMatKhauMoi(e.target.value)} placeholder="Ít nhất 8 ký tự, có ký tự đặc biệt" />
                        </label>
                        <label>
                            Xác nhận mật khẩu mới
                            <input type="password" value={xacNhan} onChange={(e) => setXacNhan(e.target.value)} />
                        </label>
                        {loiMatKhau && <p className="profile-error">{loiMatKhau}</p>}
                        {msgMatKhau && <p className="profile-ok">{msgMatKhau}</p>}
                        <button type="submit" className="profile-save">Đổi mật khẩu</button>
                    </form>
                )}
            </section>
        </div>
    );
}