import { useState } from "react";
import { formatPrice } from "../../utils/formatPrice";
import { checkVoucher, type Voucher } from "../../utils/voucher";

interface Props {
    vouchers: Voucher[];
    items: { category: string; subtotal: number }[];
    code: string;
    discount: number;
    onChange: (code: string) => void;
    disabled: boolean;
    offline: boolean;
    loading: boolean;
    retry: () => void;
}

export default function VoucherBox(props: Props) {
    const { vouchers, items, code, discount, onChange, disabled, offline, loading, retry } = props;
    const [moVoucher, setMoVoucher] = useState(false);

    return (
        <>
            <div className="checkout-voucher">
                <button
                    type="button"
                    className="checkout-voucher-bar"
                    disabled={disabled}
                    aria-expanded={moVoucher}
                    onClick={() => setMoVoucher(!moVoucher)}
                >
                    <span>
                        <i className="fa-solid fa-ticket" aria-hidden="true"></i> Voucher
                    </span>
                    <span>
                        {discount > 0 ? `${code} (−${formatPrice(discount)})` : "Chọn voucher"}
                    </span>
                </button>
                {moVoucher && (
                    <ul className="checkout-voucher-list">
                        {loading && <li>Đang tải voucher…</li>}
                        {offline && !loading && (
                            <li>
                                Không tải được voucher từ Mockoon.{" "}
                                <button type="button" onClick={retry}>Thử lại</button>
                            </li>
                        )}
                        {!loading && !offline && !vouchers.length && <li>Chưa có voucher.</li>}
                        {vouchers.map(v => {
                            const lyDo = checkVoucher(v.code, vouchers, items).error;
                            const selected = code === v.code && !lyDo;

                            return (
                                <li key={v.code}>
                                    <button
                                        type="button"
                                        disabled={disabled || Boolean(lyDo)}
                                        aria-pressed={selected}
                                        className={selected
                                            ? "checkout-voucher-item is-selected"
                                            : "checkout-voucher-item"}
                                        onClick={() => onChange(selected ? "" : v.code)}
                                    >
                                        <strong>{v.code}</strong>
                                        <span>{v.title}</span>
                                        <small>{lyDo || `Hạn dùng: ${v.expiresAt}`}</small>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
                {code && !discount && (
                    <p role="alert">
                        Voucher {code} hiện không dùng được.{" "}
                        <button type="button" disabled={disabled} onClick={() => onChange("")}>
                            Gỡ mã
                        </button>
                    </p>
                )}
            </div>
            {discount > 0 && (
                <div className="checkout-discount">
                    <span>Giảm voucher {code}</span>
                    <span>−{formatPrice(discount)}</span>
                </div>
            )}
        </>
    );
}
