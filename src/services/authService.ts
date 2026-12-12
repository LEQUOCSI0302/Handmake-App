import { apiGet } from "./api";
import type { User, UserAccount } from "../types/user.ts";

const REGISTERED_KEY = "handmake-registered-users";
const NEW_PASSWORD_KEY = "handmake-new-passwords";
const PROFILE_KEY = "handmake-profile-overrides";

interface ProfileOverride {
    name: string;
    phone: string;
    avatar?: string;
}


export interface RegisterInput {
    name: string;
    email: string;
    phone: string;
    password: string;
}

function layHoSoGhiDe(): Record<string, ProfileOverride> {
    try {
        const raw = localStorage.getItem(PROFILE_KEY);
        return raw ? (JSON.parse(raw) as Record<string, ProfileOverride>) : {};
    } catch {
        return {};
    }
}

function layTaiKhoanDaDangKy(): UserAccount[] {
    try {
        const raw = localStorage.getItem(REGISTERED_KEY);
        return raw ? (JSON.parse(raw) as UserAccount[]) : [];
    } catch {
        return [];
    }
}

function layMatKhauMoi(): Record<string, string> {
    try {
        const raw = localStorage.getItem(NEW_PASSWORD_KEY);
        return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
        return {};
    }
}

async function layTatCaTaiKhoan(): Promise<UserAccount[]> {
    let accounts: UserAccount[];
    try {
        accounts = await apiGet<UserAccount[]>("/users");
    } catch {
        throw new Error("Không kết nối được máy chủ. Bạn kiểm tra Mockoon đã chạy chưa nhé.");
    }
    const tatCa = [...accounts, ...layTaiKhoanDaDangKy()];
    const matKhauMoi = layMatKhauMoi();
    const hoSo = layHoSoGhiDe();
    return tatCa.map((account) => {
        const khoa = account.email.toLowerCase();
        const moi = matKhauMoi[khoa];
        const hs = hoSo[khoa];
        return { ...account,
            password: moi ?? account.password,
            name: hs?.name ?? account.name,
            phone: hs?.phone ?? account.phone,
            avatar: hs?.avatar ?? account.avatar,
        };
    });
}

function boMatKhau(account: UserAccount): User {
    return {
        id: account.id,
        name: account.name,
        email: account.email,
        phone: account.phone,
        role: account.role,
        avatar: account.avatar,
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

export async function verifyAccount(email: string, phone: string): Promise<void> {
    const accounts = await layTatCaTaiKhoan();

    const found = accounts.find(
        (account) =>
            account.email.toLowerCase() === email.trim().toLowerCase() &&
            account.phone === phone.trim()
    );

    if (!found) {
        throw new Error("Email hoặc số điện thoại không khớp với tài khoản nào.");
    }
}

export async function resetPassword(email: string, newPassword: string): Promise<void> {
    const accounts = await layTatCaTaiKhoan();
    const khoa = email.trim().toLowerCase();

    const found = accounts.find((account) => account.email.toLowerCase() === khoa);
    if (!found) {
        throw new Error("Không tìm thấy tài khoản.");
    }

    if (found.password === newPassword) {
        throw new Error("Mật khẩu mới phải khác mật khẩu cũ.");
    }

    const matKhauMoi = layMatKhauMoi();
    matKhauMoi[khoa] = newPassword;
    localStorage.setItem(NEW_PASSWORD_KEY, JSON.stringify(matKhauMoi));
}
export function updateProfile(email: string, name: string, phone: string, avatar?: string): void {
    const khoa = email.trim().toLowerCase();

    const hoSo = layHoSoGhiDe();
    hoSo[khoa] = { name: name.trim(), phone: phone.trim(), avatar };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(hoSo));

    const daDangKy = layTaiKhoanDaDangKy();
    const i = daDangKy.findIndex((a) => a.email.toLowerCase() === khoa);
    if (i >= 0) {
        daDangKy[i] = { ...daDangKy[i], name: name.trim(), phone: phone.trim(), avatar };
        localStorage.setItem(REGISTERED_KEY, JSON.stringify(daDangKy));
    }
}

export async function changePassword(
    email: string,
    currentPassword: string,
    newPassword: string
): Promise<void> {
    try {
        await login(email, currentPassword);
    } catch {
        throw new Error("Mật khẩu hiện tại không đúng.");
    }
    await resetPassword(email, newPassword);
}