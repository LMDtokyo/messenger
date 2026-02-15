import { notFound } from "next/navigation";
import { getAllPosts, getPost } from "@shared/lib/mdx";
import { MDXRemote } from "@shared/lib/mdx-render";

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  try {
    const { meta } = getPost(slug);
    return {
      title: `${meta.title} — Koto Blog`,
      description: meta.description,
    };
  } catch {
    return { title: "Post Not Found" };
  }
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  let post;
  try {
    post = getPost(slug);
  } catch {
    notFound();
  }

  return (
    <article className="max-w-3xl mx-auto px-6 py-12">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <time className="text-xs text-text-disabled font-mono">
            {post.meta.date}
          </time>
          {post.meta.tags.map((tag) => (
            <span
              key={tag}
              className="px-1.5 py-0.5 rounded bg-nova-cyan/10 text-xs text-nova-cyan"
            >
              {tag}
            </span>
          ))}
        </div>
        <h1 className="text-2xl font-bold text-text-primary mb-2">
          {post.meta.title}
        </h1>
        <p className="text-xs text-text-disabled">{post.meta.author}</p>
      </div>

      <MDXRemote source={post.content} />
    </article>
  );
}
