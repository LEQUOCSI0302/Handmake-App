import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getPostById } from "../../services/postService";
import {
    getCommentsByPostId,
    createComment,
    addReplyToComment,
    type BinhLuan,
    type TraLoi
} from "../../services/commentService";
import type { Post } from "../../types/post";
import "../css/BlogDetailPage.css";

export default function BlogDetailPage() {
    const { id } = useParams();

    return <BlogDetail key={id} id={id} />;
}

function BlogDetail({ id }: { id?: string }) {
    const [dangGui, setDangGui] = useState(false);
    const [thongBao, setThongBao] = useState("");
    const [loiBinhLuan, setLoiBinhLuan] = useState("");
    const [loiTaiBinhLuan, setLoiTaiBinhLuan] = useState(false);
    const [baiViet, setBaiViet] = useState<Post | null>(null);
    const [dangTai, setDangTai] = useState(true);
    const [loi, setLoi] = useState("");

    const [danhSachBinhLuan, setDanhSachBinhLuan] = useState<BinhLuan[]>([]);
    const [tenNguoiBinhLuan, setTenNguoiBinhLuan] = useState("");
    const [binhLuanMoi, setBinhLuanMoi] = useState("");
    const [idDangTraLoi, setIdDangTraLoi] = useState<string | null>(null);
    const [noiDungTraLoi, setNoiDungTraLoi] = useState("");

    useEffect(() => {
        let conHoatDong = true;

        async function taiDuLieu() {
            if (!id) return;

            try {
                setDangTai(true);
                const [duLieuBaiViet, duLieuBinhLuan] = await Promise.all([
                    getPostById(id),
                    getCommentsByPostId(id).catch(() => {
                        if (conHoatDong) setLoiTaiBinhLuan(true);
                        return [];
                    })
                ]);

                if (conHoatDong) {
                    if (duLieuBaiViet) {
                        setBaiViet(duLieuBaiViet);
                        setDanhSachBinhLuan(duLieuBinhLuan);
                        setLoi("");
                    } else {
                        setLoi("Không tìm thấy bài viết này.");
                    }
                }
            } catch (err) {
                if (conHoatDong) {
                    setLoi("Lỗi khi tải bài viết. Vui lòng thử lại sau.");
                }
            } finally {
                if (conHoatDong) {
                    setDangTai(false);
                }
            }
        }

        taiDuLieu();

        return () => {
            conHoatDong = false;
        };
    }, [id]);

    const xuLyGuiBinhLuan = async (e: React.FormEvent) => {
        e.preventDefault();
        if (dangGui || !id || !binhLuanMoi.trim()) return;
        setDangGui(true);
        setLoiBinhLuan("");
        setThongBao("");

        try {
            const blMoi = await createComment({
                postId: id,
                ten: tenNguoiBinhLuan.trim() || "Khách",
                ngay: new Date().toISOString(),
                noiDung: binhLuanMoi.trim(),
                traLoi: []
            });

            setDanhSachBinhLuan((prev) => [blMoi, ...prev]);
            setBinhLuanMoi("");
            setThongBao("Đã gửi bình luận.");
        } catch (error) {
            setLoiBinhLuan(error instanceof Error ? error.message : "Gửi thất bại. Vui lòng thử lại.");
        } finally {
            setDangGui(false);
        }
    };

    const xuLyGuiTraLoi = async (e: React.FormEvent, binhLuanGoc: BinhLuan) => {
        e.preventDefault();
        if (dangGui || !noiDungTraLoi.trim()) return;
        setDangGui(true);
        setLoiBinhLuan("");
        setThongBao("");

        const tlMoi: Omit<TraLoi, "id"> = {
            ten: tenNguoiBinhLuan.trim() || "Khách",
            ngay: new Date().toISOString(),
            noiDung: noiDungTraLoi.trim()
        };

        try {
            const traLoi = await addReplyToComment(binhLuanGoc, tlMoi);
            setDanhSachBinhLuan((prev) =>
                prev.map((bl) => (bl.id === binhLuanGoc.id ? { ...bl, traLoi: [...bl.traLoi, traLoi] } : bl))
            );
            setIdDangTraLoi(null);
            setNoiDungTraLoi("");
            setThongBao("Đã gửi trả lời.");
        } catch (error) {
            setLoiBinhLuan(error instanceof Error ? error.message : "Gửi thất bại. Vui lòng thử lại.");
        } finally {
            setDangGui(false);
        }
    };

    return (
        <main className="blog-detail-page">
            <div className="blog-detail-container">
                <div className="blog-detail-nav">
                    <Link to="/blog" className="blog-back-link">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            fill="currentColor"
                            viewBox="0 0 16 16"
                        >
                            <path
                                fillRule="evenodd"
                                d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0z"
                            />
                        </svg>
                        Tất cả bài viết
                    </Link>
                </div>

                {dangTai && (
                    <div className="blog-detail-status">
                        <p>Đang tải bài viết...</p>
                    </div>
                )}

                {loi && (
                    <div className="blog-detail-status error">
                        <p>{loi}</p>
                    </div>
                )}

                {!dangTai && !loi && baiViet && (
                    <>
                        <article className="blog-detail-article">
                            <div className="blog-detail-hero">
                                <header className="blog-detail-header">
                                    <div className="blog-detail-meta">
                                        <span className="blog-detail-author">{baiViet.author}</span>
                                        <span aria-hidden="true">·</span>
                                        <time dateTime={baiViet.date}>
                                            {new Date(baiViet.date).toLocaleDateString("vi-VN", {
                                                day: "2-digit",
                                                month: "long",
                                                year: "numeric"
                                            })}
                                        </time>
                                    </div>

                                    <h1 className="blog-detail-title">
                                        {baiViet.title}
                                    </h1>
                                    <p className="blog-detail-excerpt">{baiViet.excerpt}</p>
                                    <a className="blog-comment-link" href="#binh-luan">Đến phần bình luận <span aria-hidden="true">↓</span></a>
                                </header>

                                <div className="blog-detail-image">
                                    <img
                                        src={baiViet.image}
                                        alt={baiViet.title}
                                        fetchPriority="high"
                                    />
                                </div>

                            </div>

                            <div className="blog-detail-content">
                                {baiViet.content?.split("\n").filter((p) => p.trim() !== "").map((doanVan, index) => (
                                    <p key={index}>{doanVan.trim()}</p>
                                ))}
                            </div>
                        </article>

                        <section
                            className="blog-comments-section"
                            id="binh-luan"
                            aria-labelledby="comments-heading"
                            tabIndex={-1}
                        >
                            <h2 id="comments-heading" className="comments-title">Bình luận <span>({danhSachBinhLuan.length})</span></h2>

                            {loiTaiBinhLuan && <p role="alert">Không tải được danh sách bình luận. Vui lòng tải lại trang.</p>}
                            {thongBao && <p role="status">{thongBao}</p>}
                            {loiBinhLuan && <p role="alert">{loiBinhLuan}</p>}
                            <form className="comment-form" onSubmit={xuLyGuiBinhLuan}>
                                <label htmlFor="comment-name">Tên hiển thị <span>(tùy chọn)</span></label>
                                <input
                                    id="comment-name"
                                    type="text"
                                    className="comment-name-input"
                                    placeholder="Khách"
                                    value={tenNguoiBinhLuan}
                                    onChange={(e) => setTenNguoiBinhLuan(e.target.value)}
                                />
                                <label htmlFor="comment-text">Nội dung bình luận</label>
                                <textarea
                                    id="comment-text"
                                    disabled={dangGui}
                                    className="comment-input"
                                    placeholder="Chia sẻ suy nghĩ của bạn về bài viết..."
                                    value={binhLuanMoi}
                                    onChange={(e) => setBinhLuanMoi(e.target.value)}
                                    rows={3}
                                />
                                <button
                                    type="submit"
                                    disabled={dangGui || !binhLuanMoi.trim()}
                                    className="comment-submit-btn"
                                >Gửi bình luận</button>
                            </form>

                            {danhSachBinhLuan.length === 0 ? !loiTaiBinhLuan && (
                                <div className="comments-empty">
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="48"
                                        height="48"
                                        fill="currentColor"
                                        viewBox="0 0 16 16"
                                    >
                                        <path d="M2.678 11.894a1 1 0 0 1 .287.801 11 11 0 0 1-.398 2c1.395-.323 2.247-.697 2.634-.893a1 1 0 0 1 .71-.074A8 8 0 0 0 8 14c3.996 0 7-2.807 7-6s-3.004-6-7-6-7 2.808-7 6c0 1.468.617 2.83 1.678 3.894m-.493 3.905a22 22 0 0 1-.713.129c-.2.032-.352-.176-.273-.362a10 10 0 0 0 .244-.637l.003-.01c.248-.72.35-1.548.31-2.31a7 7 0 0 1-2.2-4.609c0-3.866 3.582-7 8-7s8 3.134 8 7-3.582 7-8 7a9 9 0 0 1-2.347-.306c-.52.263-1.639.742-3.468 1.105" />
                                    </svg>
                                    <p>Hiện tại chưa có bình luận nào.</p>
                                    <span>Hãy là người đầu tiên chia sẻ suy nghĩ của bạn!</span>
                                </div>
                            ) : (
                                <div className="comments-list">
                                    {danhSachBinhLuan.map((bl) => (
                                        <div key={bl.id} className="comment-item">
                                            <div className="comment-avatar">
                                                {bl.ten.charAt(0).toUpperCase()}
                                            </div>
                                            <div className="comment-body">
                                                <div className="comment-header">
                                                    <span className="comment-author">{bl.ten}</span>
                                                    <span className="comment-date">
                                                {new Date(bl.ngay).toLocaleDateString("vi-VN")}
                                            </span>
                                                </div>
                                                <p className="comment-content">{bl.noiDung}</p>

                                                <button
                                                    type="button"
                                                    disabled={dangGui}
                                                    className="comment-reply-btn"
                                                    onClick={() => {
                                                        setIdDangTraLoi(idDangTraLoi === bl.id ? null : bl.id);
                                                        setNoiDungTraLoi("");
                                                    }}
                                                >
                                                    Trả lời
                                                </button>

                                                {idDangTraLoi === bl.id && (
                                                    <form className="comment-reply-form" onSubmit={(e) => xuLyGuiTraLoi(e, bl)}>
                                            <textarea
                                                disabled={dangGui}
                                                className="comment-input reply-input"
                                                aria-label={`Trả lời ${bl.ten}`}
                                                placeholder={`Trả lời ${bl.ten}...`}
                                                value={noiDungTraLoi}
                                                onChange={(e) => setNoiDungTraLoi(e.target.value)}
                                                rows={2}
                                            />
                                                        <div className="reply-actions">
                                                            <button
                                                                type="button"
                                                                disabled={dangGui}
                                                                className="comment-cancel-btn"
                                                                onClick={() => setIdDangTraLoi(null)}
                                                            >Hủy</button>
                                                            <button
                                                                type="submit"
                                                                disabled={dangGui || !noiDungTraLoi.trim()}
                                                                className="comment-submit-btn small"
                                                            >Gửi</button>
                                                        </div>
                                                    </form>
                                                )}

                                                {bl.traLoi && bl.traLoi.length > 0 && (
                                                    <div className="replies-list">
                                                        {bl.traLoi.map((tl) => (
                                                            <div key={tl.id} className="comment-item reply-item">
                                                                <div className="comment-avatar small-avatar">
                                                                    {tl.ten.charAt(0).toUpperCase()}
                                                                </div>
                                                                <div className="comment-body">
                                                                    <div className="comment-header">
                                                                        <span className="comment-author">{tl.ten}</span>
                                                                        <span className="comment-date">
                                                                {new Date(tl.ngay).toLocaleDateString("vi-VN")}
                                                            </span>
                                                                    </div>
                                                                    <p className="comment-content">{tl.noiDung}</p>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </>
                )}
            </div>
        </main>
    );
}
