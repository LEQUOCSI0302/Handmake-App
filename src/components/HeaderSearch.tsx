import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Product } from "../types/product";
import { getProducts } from "../services/productService";
import { normalizeText } from "../utils/normalizeText";
import { formatPrice } from "../utils/formatPrice";
import "./css/headerSearch.css";

const SO_GOI_Y = 5;
const NO_IMAGE = "https://placehold.co/100x100/e7decf/81614a?text=H";

export default function HeaderSearch() {
    const navigate = useNavigate();
    const khungRef = useRef<HTMLDivElement>(null);
    const [products, setProducts] = useState<Product[]>([]);
    const [tuKhoa, setTuKhoa] = useState("");
    const [moGoiY, setMoGoiY] = useState(false);

    useEffect(() => {
        getProducts()
            .then((data) => setProducts(data))
            .catch(() => setProducts([]));
    }, []);

    useEffect(() => {
        function bamRaNgoai(e: MouseEvent) {
            if (khungRef.current && !khungRef.current.contains(e.target as Node)) {
                setMoGoiY(false);
            }
        }
        document.addEventListener("mousedown", bamRaNgoai);
        return () => {
            document.removeEventListener("mousedown", bamRaNgoai);
        };
    }, []);

    const tuKhoaGon = tuKhoa.trim();
    const goiY =
        tuKhoaGon === ""
            ? []
            : products.filter((p) => normalizeText(p.name).includes(normalizeText(tuKhoaGon)));

    function dongVaXoa() {
        setMoGoiY(false);
        setTuKhoa("");
    }

    function xemTatCa() {
        navigate(`/san-pham?tim=${encodeURIComponent(tuKhoaGon)}`, {
            state: { tuKhoa: tuKhoaGon },
        });
        dongVaXoa();
    }

    function xuLyTimKiem(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (tuKhoaGon !== "") {
            xemTatCa();
        }
    }

    return (
        <div className="header-search" ref={khungRef}>
            <form onSubmit={xuLyTimKiem}>
                <input
                    type="text"
                    placeholder="Tìm sản phẩm..."
                    aria-label="Tìm sản phẩm"
                    value={tuKhoa}
                    onChange={(e) => {
                        setTuKhoa(e.target.value);
                        setMoGoiY(true);
                    }}
                    onFocus={() => setMoGoiY(true)}
                    onClick={() => setMoGoiY(true)}
                    onKeyDown={(e) => {
                        if (e.key === "Escape") {
                            setMoGoiY(false);
                        }
                    }}
                />
                <button type="submit" aria-label="Tìm kiếm">
                    <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                </button>
            </form>

            {moGoiY && tuKhoaGon !== "" && (
                <div className="header-search-dropdown">
                    {goiY.length === 0 ? (
                        <p className="header-search-empty">Không tìm thấy sản phẩm nào.</p>
                    ) : (
                        <>
                            <p className="header-search-title">Sản phẩm gợi ý</p>

                            {goiY.slice(0, SO_GOI_Y).map((p) => {
                                let giamGia = 0;
                                if (p.oldPrice) {
                                    giamGia = Math.round((1 - p.price / p.oldPrice) * 100);
                                }

                                return (
                                    <Link
                                        key={p.id}
                                        to={`/san-pham/${p.id}`}
                                        className="header-search-item"
                                        onClick={dongVaXoa}
                                    >
                                        <img
                                            src={p.image}
                                            alt={p.name}
                                            onError={(e) => {
                                                if (e.currentTarget.src !== NO_IMAGE) {
                                                    e.currentTarget.src = NO_IMAGE;
                                                }
                                            }}
                                        />
                                        <div className="header-search-info">
                                            <span className="header-search-name">{p.name}</span>
                                            <span className="header-search-price">
                                                {giamGia > 0 && (
                                                    <span className="header-search-sale">-{giamGia}%</span>
                                                )}
                                                {p.oldPrice ? <s>{formatPrice(p.oldPrice)}</s> : null}
                                                <b>{formatPrice(p.price)}</b>
                                            </span>
                                        </div>
                                    </Link>
                                );
                            })}

                            <button type="button" className="header-search-all" onClick={xemTatCa}>
                                Xem tất cả {goiY.length} kết quả
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
