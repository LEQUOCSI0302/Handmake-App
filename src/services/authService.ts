import { apiGet } from "./api";
import type { User, UserAccount } from "../types/user.ts";

const REGISTERED_KEY = "handmake-registered-users";

export interface RegisterInput {
    name: string;
    email: string;
    phone: string;
    password: string;
}

function layTaiKhoanDaDangKy(): UserAccount[] {
    try {
        const raw = localStorage.getItem(REGISTERED_KEY);
        return raw ? (JSON.parse(raw) as UserAccount[]) : [];
    } catch {
        return [];
    }
}

async function layTatCaTaiKhoan(): Promise<UserAccount[]> {
    let accounts: UserAccount[];
    try {
        accounts = await apiGet<UserAccount[]>("/users");
    } catch {
        throw new Error("Không kết nối được máy chủ. Bạn kiểm tra Mockoon đã chạy chưa nhé.");
    }
    return [...accounts, ...layTaiKhoanDaDangKy()];
}

function boMatKhau(account: UserAccount): User {
    return {
        id: account.id,
        name: account.name,
        email: account.email,
        phone: account.phone,
        role: account.role,
    };
}

export async function login(email: string, password: string): Promise<User> {
    const accounts = await layTatCaTaiKhoan();

    const found = accounts.find(
        (account) =>
            account.email.toLowerCase() === email.trim().toLowerCase() &&
            account.password === password
    );

    if (!found) {
        throw new Error("Email hoặc mật khẩu không đúng.");
    }

    return boMatKhau(found);
}

export async function register(input: RegisterInput): Promise<User> {
    const accounts = await layTatCaTaiKhoan();
    const email = input.email.trim().toLowerCase();

    const daCo = accounts.some((account) => account.email.toLowerCase() === email);
    if (daCo) {
        throw new Error("Email này đã được đăng ký. Bạn hãy đăng nhập hoặc dùng email khác.");
    }

    const taiKhoanMoi: UserAccount = {
        id: Date.now(),
        name: input.name.trim(),
        email: email,
        phone: input.phone.trim(),
        role: "customer",
        password: input.password,
    };

    const danhSachMoi = [...layTaiKhoanDaDangKy(), taiKhoanMoi];
    localStorage.setItem(REGISTERED_KEY, JSON.stringify(danhSachMoi));

    return boMatKhau(taiKhoanMoi);
}
