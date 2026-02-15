import Link from "next/link";
import type { BlogPostMeta } from "@shared/lib/mdx";

export function PostCard({ post }: { post: BlogPostMeta }) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className="block surface rounded-lg border border-nova-smoke/30 p-6 hover:border-nova-cyan/30 transition-colors"
    >
      <div className="flex items-center gap-2 mb-3">
        <time className="text-xs text-text-disabled font-mono">{post.date}</time>
        {post.tags.map((tag) => (
          <span
            key={tag}
            className="px-1.5 py-0.5 rounded bg-nova-cyan/10 text-xs text-nova-cyan"
          >
            {tag}
          </span>
        ))}
      </div>
      <h2 className="text-base font-semibold text-text-primary mb-2">
        {post.title}
      </h2>
      <p className="text-sm text-text-secondary line-clamp-2">
        {post.description}
      </p>
      <p className="text-xs text-text-disabled mt-3">{post.author}</p>
    </Link>
  );
}
