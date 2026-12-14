import "../css/ContactPage.css";
import React from "react";
function ContactForm(){
    const [form, setForm] = React.useState({ name: "",email: "", phone: "", note: "" });
    const [sent, setSent] = React.useState(false);
    const [error, setError] = React.useState("");
    function hanldeSubmit(e: React.FormEvent){
        e.preventDefault();
        if(!form.name.trim() || !form.email.trim() || !form.phone.trim()){
            setError("Vui lòng điền đủ họ tên, email và số điện thoại.");
            return;
        }
        if(!/^\S+@\S+\.\S+$/.test(form.email.trim())){
            setError("Email chưa đúng định dạng.");
            return;
        }
        if(!/^\+?\d{9,15}$/.test(form.phone.replace(/[\s().-]/g, ""))){
            setError("Số điện thoại chưa hợp lệ.");
            return;
        }
        const saved = JSON.parse(localStorage.getItem("lien-he") ?? "[]");
        saved.push({ ...form, at: new Date().toISOString() });
        localStorage.setItem("lien-he", JSON.stringify(saved));
        setForm({ name: "", email: "", phone: "", note: "" });
        setError("");
        setSent(true);
    }
    return (
        <>
            {sent ? (
                <div className="contact-success">
                    <p>Cảm ơn bạn đã liên hệ với chúng tôi. Chúng tôi sẽ đưa ra câu trả lời sớm nhất.</p>
                    <button type="button" onClick={() => setSent(false)}>Gửi liên hệ khác</button>
                </div>
            ) : (<form className="contact-form" onSubmit={hanldeSubmit} action="">
                <label>Họ và tên</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value})}></input>
                <label>Email của bạn</label>
                <input type = "email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value})}></input>
                <label>Số điện thoại</label>
                <input type = "tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value})}></input>
                <label>Ghi chú (Không bắt buộc)</label>
                <textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}></textarea>
                {error && <p className="contact-error">{error}</p>}
                <button type="submit">Gửi</button>
            </form>)}
            {/* Nhúng địa chỉ liên hệ vào trang liên hệ*/}
            <iframe className = "contact-map"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d15673.386852635864!2d106.78552333812864!3d10.861212108876158!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3175276398969f7b%3A0x9672b7efd0893fc4!2zVHLGsOG7nW5nIMSQ4bqhaSBo4buNYyBOw7RuZyBMw6JtIFRQLiBI4buTIENow60gTWluaA!5e0!3m2!1svi!2s!4v1793892886747!5m2!1svi!2s"
                loading="lazy"></iframe>
        </>
    );
}

export default ContactForm;