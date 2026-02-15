import type { Metadata } from "next";
import { getAllPosts } from "@shared/lib/mdx";
import { PostCard } from "./_components/post-card";

export const metadata: Metadata = {
  title: "Blog — Koto Messenger",
  description: "News, updates, and technical articles from the Koto Messenger team.",
};

export default function BlogPage() {
  const posts = getAllPosts();

  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <h1 className="text-2xl font-bold text-text-primary mb-2">Blog</h1>
      <p className="text-sm text-text-secondary mb-10">
        News and updates from the Koto team
      </p>

      {posts.length === 0 ? (
        <p className="text-sm text-text-disabled">No posts yet.</p>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
