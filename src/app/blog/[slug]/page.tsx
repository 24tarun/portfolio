import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPost } from "@/lib/blog";
import { assetUrl } from "@/lib/blog-assets";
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
    <article className="blog-article">
      <header className="blog-article-heading">
        <a className="back-link" href="/">← Home</a>
        <h1>{post.title}</h1>
        <time dateTime={post.date}>{post.date}</time>
      </header>
      <Markdown source={post.body} resolveImage={url => assetUrl(slug, url)} />
    </article>
    <footer><span>Tarun Hariharan</span></footer>
  </main>;
}
