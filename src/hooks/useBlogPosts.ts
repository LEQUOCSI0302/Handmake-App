import { useEffect, useState } from "react";
import { getPosts } from "../services/postService";
import type { Post } from "../types/post";

export function useBlogPosts() {
    const [posts, setPosts] = useState<Post[]>([]);
    const [dangTai, setDangTai] = useState(true);
    const [loi, setLoi] = useState("");

    useEffect(() => {
        let active = true;
        let loading = false;

        async function load() {
            if (loading) return;
            loading = true;
            try {
                const data = await getPosts();
                if (!active) return;
                setPosts(data);
                setLoi("");
            } catch {
                if (!active) return;
                setPosts([]);
                setLoi("Không tải được bài viết. Hãy bật Mockoon và kiểm tra GET /posts.");
            } finally {
                loading = false;
                if (active) setDangTai(false);
            }
        }

        void load();
        const timer = window.setInterval(load, 5000);
        window.addEventListener("focus", load);
        return () => {
            active = false;
            window.clearInterval(timer);
            window.removeEventListener("focus", load);
        };
    }, []);

    return { posts, dangTai, loi };
}
