export interface TraLoi {
    id: string;
    ten: string;
    ngay: string;
    noiDung: string;
}

export interface BinhLuan {
    id: string;
    postId: string;
    ten: string;
    ngay: string;
    noiDung: string;
    traLoi: TraLoi[];
}

const API_URL = `${import.meta.env.VITE_BLOG_API_BASE_URL ?? "/api"}/comments`;

type CommentRow = BinhLuan & { parentId?: string };

function thoiGian(ngay: unknown): number {
    const ms = typeof ngay === "string" ? Date.parse(ngay) : ngay;
    return typeof ms === "number" && Number.isFinite(ms) ? ms : -Infinity;
}

export async function getCommentsByPostId(postId: string): Promise<BinhLuan[]> {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error("Không tải được bình luận.");
    const rows: CommentRow[] = await response.json();
    const comments = new Map<string, BinhLuan>();
    const matching = rows.filter(row => String(row.postId) === postId);
    for (const row of matching) {
        if (!row.parentId) comments.set(String(row.id), { ...row, traLoi: [...(row.traLoi ?? [])] });
    }
    for (const row of matching) {
        if (row.parentId) comments.get(row.parentId)?.traLoi.push(row);
    }
    return Array.from(comments.values()).sort((a, b) => thoiGian(b.ngay) - thoiGian(a.ngay));
}

async function saveComment(row: Omit<CommentRow, "id">): Promise<CommentRow> {
    const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(row)
    });
    if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message || `Không gửi được bình luận (HTTP ${response.status}).`);
    }
    return response.json();
}

export function createComment(comment: Omit<BinhLuan, "id">) {
    return saveComment(comment);
}

export function addReplyToComment(parent: BinhLuan, reply: Omit<TraLoi, "id">) {
    return saveComment({ ...reply, postId: parent.postId, parentId: String(parent.id), traLoi: [] });
}
