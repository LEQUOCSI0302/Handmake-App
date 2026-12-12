import { blogRequest } from "./blogApi";
import type { Post } from "../types/post";

export async function getPosts(): Promise<Post[]> {
    const response = await blogRequest("/posts");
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