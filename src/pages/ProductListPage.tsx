import { useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import type { Product } from "../types/product";
import { getProducts } from "../services/productService";
import { normalizeText } from "../utils/normalizeText";
import ProductCard from "../components/ProductCard";
import "./css/ProductListPage.css";

const TAT_CA = "Tất cả";
const MAC_DINH = "mac-dinh";
const SO_MOI_TRANG = 12;

export default function ProductListPage() {
    const [products, setProducts] = useState<Product[]>([]);
    const [dangTai, setDangTai] = useState(true);
    const [loi, setLoi] = useState("");
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();

    const danhMuc = searchParams.get("danh-muc") || TAT_CA;
    const sapXep = searchParams.get("sap-xep") || MAC_DINH;
    const [tuKhoa, setTuKhoa] = useState(searchParams.get("tim") || "");

    useEffect(() => {
        getProducts()
            .then((data) => setProducts(data))
            .catch(() => setLoi("Không tải được sản phẩm. Bạn kiểm tra Mockoon đã chạy chưa nhé."))
            .finally(() => setDangTai(false));
    }, []);

    const [stateCu, setStateCu] = useState(location.state);
    if (location.state !== stateCu) {
        setStateCu(location.state);
        const state = location.state as { tuKhoa?: string } | null;
        if (state?.tuKhoa !== undefined) {
            setTuKhoa(state.tuKhoa);
        }
    }

    const cacDanhMuc = [TAT_CA, ...new Set(products.map((p) => p.category))];

    const sanPhamHienThi = products.filter(
        (p) =>
            (danhMuc === TAT_CA || p.category === danhMuc) &&
            normalizeText(p.name).includes(normalizeText(tuKhoa))
    );

    if (sapXep === "gia-tang") {
        sanPhamHienThi.sort((a, b) => a.price - b.price);
    } else if (sapXep === "gia-giam") {
        sanPhamHienThi.sort((a, b) => b.price - a.price);
    }

    const tongSoTrang = Math.max(1, Math.ceil(sanPhamHienThi.length / SO_MOI_TRANG));
    let trangHienTai = Number(searchParams.get("trang")) || 1;
    if (trangHienTai < 1) {
        trangHienTai = 1;
    }
    if (trangHienTai > tongSoTrang) {
        trangHienTai = tongSoTrang;
    }

    const viTriDau = (trangHienTai - 1) * SO_MOI_TRANG;
    const sanPhamTrangNay = sanPhamHienThi.slice(viTriDau, viTriDau + SO_MOI_TRANG);

    const cacTrang: number[] = [];
    for (let i = 1; i <= tongSoTrang; i++) {
        cacTrang.push(i);
    }

    function doiThamSo(ten: string, giaTri: string, giaTriMacDinh: string) {
        const thamSoMoi = new URLSearchParams(searchParams);
        if (giaTri === giaTriMacDinh) {
            thamSoMoi.delete(ten);
        } else {
            thamSoMoi.set(ten, giaTri);
        }
        if (ten !== "trang") {
            thamSoMoi.delete("trang");
        }
        setSearchParams(thamSoMoi, { replace: ten === "tim" });
    }

    function chuyenTrang(trang: number) {
        doiThamSo("trang", String(trang), "1");
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function timKiem(giaTri: string) {
        setTuKhoa(giaTri);
        doiThamSo("tim", giaTri, "");
    }

    function demSanPham(ten: string): number {
        if (ten === TAT_CA) {
            return products.length;
        }
        return products.filter((p) => p.category === ten).length;
    }

    return (
        <main className="product-page">
            <div className="product-page-banner">
                <h1>Sản phẩm</h1>
                <p>
                    <Link to="/">Trang chủ</Link> / Sản phẩm
                </p>
            </div>

            <div className="product-page-container">
                {dangTai && <p className="product-page-message">Đang tải sản phẩm...</p>}
                {loi && <p className="product-page-message product-page-error">{loi}</p>}

                {!dangTai && !loi && (
                    <div className="product-page-layout">
                        <aside className="product-sidebar">
                            <h3>Danh mục</h3>
                            <ul>
                                {cacDanhMuc.map((ten) => (
                                    <li key={ten}>
                                        <button
                                            type="button"
                                            className={
                                                ten === danhMuc
                                                    ? "product-sidebar-item active"
                                                    : "product-sidebar-item"
                                            }
                                            onClick={() => doiThamSo("danh-muc", ten, TAT_CA)}
                                        >
                                            {ten}
                                            <span>{demSanPham(ten)}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </aside>

                        <div className="product-main">
                            <div className="product-toolbar">
                                <p className="product-page-count">
                                    {sanPhamHienThi.length === 0
                                        ? "Hiển thị 0 sản phẩm"
                                        : `Hiển thị ${viTriDau + 1}–${viTriDau + sanPhamTrangNay.length} trên ${sanPhamHienThi.length} sản phẩm`}
                                </p>

                                <div className="product-search">
                                    <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                                    <input
                                        type="text"
                                        placeholder="Tìm theo tên sản phẩm..."
                                        aria-label="Tìm theo tên sản phẩm"
                                        value={tuKhoa}
                                        onChange={(e) => timKiem(e.target.value)}
                                    />
                                    {tuKhoa && (
                                        <button
                                            type="button"
                                            className="product-search-clear"
                                            onClick={() => timKiem("")}
                                            aria-label="Xóa từ khóa"
                                        >
                                            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                                        </button>
                                    )}
                                </div>

                                <label className="product-sort">
                                    Sắp xếp:
                                    <select
                                        value={sapXep}
                                        onChange={(e) =>
                                            doiThamSo("sap-xep", e.target.value, MAC_DINH)
                                        }
                                    >
                                        <option value={MAC_DINH}>Mặc định</option>
                                        <option value="gia-tang">Giá: thấp đến cao</option>
                                        <option value="gia-giam">Giá: cao đến thấp</option>
                                    </select>
                                </label>
                            </div>

                            {sanPhamHienThi.length === 0 ? (
                                <p className="product-page-message">
                                    {tuKhoa
                                        ? `Không tìm thấy sản phẩm nào với từ khóa "${tuKhoa}".`
                                        : "Không có sản phẩm nào trong danh mục này."}
                                </p>
                            ) : (
                                <div className="product-page-grid">
                                    {sanPhamTrangNay.map((product) => (
                                        <ProductCard key={product.id} product={product} />
                                    ))}
                                </div>
                            )}

                            {tongSoTrang > 1 && (
                                <nav className="pagination" aria-label="Phân trang">
                                    <button
                                        type="button"
                                        className="pagination-item"
                                        onClick={() => chuyenTrang(trangHienTai - 1)}
                                        disabled={trangHienTai === 1}
                                        aria-label="Trang trước"
                                    >
                                        <i className="fa-solid fa-chevron-left" aria-hidden="true"></i>
                                    </button>

                                    {cacTrang.map((trang) => (
                                        <button
                                            key={trang}
                                            type="button"
                                            className={
                                                trang === trangHienTai
                                                    ? "pagination-item active"
                                                    : "pagination-item"
                                            }
                                            onClick={() => chuyenTrang(trang)}
                                            aria-current={trang === trangHienTai ? "page" : undefined}
                                        >
                                            {trang}
                                        </button>
                                    ))}

                                    <button
                                        type="button"
                                        className="pagination-item"
                                        onClick={() => chuyenTrang(trangHienTai + 1)}
                                        disabled={trangHienTai === tongSoTrang}
                                        aria-label="Trang sau"
                                    >
                                        <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
                                    </button>
                                </nav>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
}
