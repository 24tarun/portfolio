import Link from "next/link";
import { getPosts } from "@/lib/blog";

export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const posts = await getPosts();
  return <main className="page-shell blog-shell">
    <header className="site-header"><a className="site-name" href="/">Tarun Hariharan</a><nav><a href="/">Home</a><a href="/admin">Editor</a></nav></header>
    <section className="blog-intro"><span className="eyebrow">NOTES & IDEAS</span><h1>Writing</h1><p>A collection of things I’ve been thinking about, learning, and making.</p></section>
    <div className="post-list">{posts.length ? posts.map((post) => <Link className="post-card" href={`/blog/${post.slug}`} key={post.slug}>
      <div className="post-card-meta"><time dateTime={post.date}>{post.date}</time><span>{post.tags.filter((tag) => tag !== "draft").join(" · ")}</span></div>
      <h2>{post.title}<span aria-hidden="true">↗</span></h2><p>{post.description || post.body.slice(0, 170).replace(/[#*`]/g, "")}...</p>
    </Link>) : <div className="empty-posts"><h2>Your writing starts here.</h2><p>Sign in to create your first post.</p><Link className="button button-secondary" href="/admin">Open the editor <span aria-hidden="true">↗</span></Link></div>}</div>
    <footer><span>© {new Date().getFullYear()} Tarun Hariharan</span><a href="/admin">Write a post ↗</a></footer>
  </main>;
}
