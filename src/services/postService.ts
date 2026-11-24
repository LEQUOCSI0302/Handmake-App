import type { Post } from "../types/post";

export async function getPosts(): Promise<Post[]> {
    const response = await fetch(`${import.meta.env.VITE_BLOG_API_BASE_URL ?? "/api"}/posts`);
    if (!response.ok) throw new Error(`Không tải được bài viết (HTTP ${response.status}).`);
    const data: Post[] = await response.json();

    if (!Array.isArray(data)) {
        throw new Error("Dữ liệu lỗi");
    }

    return data;
}

export async function getPostById(
    id: string
): Promise<Post | undefined> {
    const posts = await getPosts();

    return posts.find((post) => String(post.id) === id);
}