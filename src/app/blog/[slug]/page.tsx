import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPost } from "@/lib/blog";
import { Markdown } from "@/components/markdown";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  return { title: post ? `${post.title} — Tarun Hariharan` : "Post not found" };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post || post.draft) notFound();
  return <main className="page-shell blog-shell">
    <header className="site-header"><a className="site-name" href="/">Tarun Hariharan</a></header>
    <article className="blog-article"><a className="back-link" href="/">← Home</a><div className="blog-article-heading"><span className="eyebrow">{post.date}</span><h1>{post.title}</h1></div><Markdown source={post.body} /></article>
    <footer><span>© {new Date().getFullYear()} Tarun Hariharan</span></footer>
  </main>;
}
