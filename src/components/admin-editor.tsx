"use client";

import { useEffect, useMemo, useState } from "react";
import { Markdown } from "@/components/markdown";
import type { Post } from "@/lib/blog";

const blank = (): Post => ({ slug: "", title: "", description: "", date: new Date().toISOString().slice(0, 10), tags: [], body: "" });

export function AdminEditor({ login, name }: { login: string; name: string }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [post, setPost] = useState<Post>(blank);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(false);
  const [filter, setFilter] = useState("all");
  const isDraft = post.tags.includes("draft");
  const visiblePosts = useMemo(() => posts.filter((item) => filter === "all" || (filter === "drafts" ? item.tags.includes("draft") : !item.tags.includes("draft"))), [posts, filter]);

  async function refresh() {
    setLoading(true);
    const response = await fetch("/api/blog/posts", { cache: "no-store" });
    if (response.ok) setPosts(await response.json() as Post[]);
    setLoading(false);
  }
  useEffect(() => { void refresh(); }, []);

  function choose(item: Post) { setPost({ ...item, tags: [...item.tags] }); setPreview(false); setMessage(""); }
  function setField<K extends keyof Post>(key: K, value: Post[K]) { setPost((current) => ({ ...current, [key]: value })); }
  async function save(publish?: boolean) {
    if (!post.title.trim() || !post.body.trim()) { setMessage("Add a title and some writing before saving."); return; }
    setSaving(true); setMessage("");
    const tags = post.tags.filter((tag) => tag !== "draft");
    if (publish === false || (publish === undefined && isDraft)) tags.push("draft");
    const response = await fetch("/api/blog/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...post, tags }) });
    const result = await response.json() as { error?: string; slug?: string };
    setSaving(false);
    if (!response.ok) { setMessage(result.error || "Could not save your post."); return; }
    setMessage(publish === true ? "Your post is live. A site deployment will publish it shortly." : "Saved to GitHub. A site deployment will pick it up shortly.");
    await refresh();
    if (result.slug) setPost((current) => ({ ...current, slug: result.slug! }));
  }
  async function remove() {
    if (!post.slug || !window.confirm(`Delete “${post.title}” from the repository?`)) return;
    const response = await fetch(`/api/blog/posts/${post.slug}`, { method: "DELETE" });
    if (!response.ok) { setMessage("Could not delete the post."); return; }
    setMessage("Post deleted from GitHub."); setPost(blank()); await refresh();
  }
  async function upload(file?: File) {
    if (!file) return;
    setSaving(true); setMessage("Uploading image to GitHub…");
    const form = new FormData(); form.set("file", file);
    const response = await fetch("/api/blog/upload", { method: "POST", body: form });
    const result = await response.json() as { error?: string; markdown?: string };
    setSaving(false);
    if (!response.ok) { setMessage(result.error || "Upload failed."); return; }
    setField("body", `${post.body}${post.body.endsWith("\n") ? "" : "\n"}\n${result.markdown}\n`);
    setMessage("Image committed. The Markdown image link was added to your post.");
  }

  return <div className="editor-layout">
    <aside className="editor-sidebar"><div className="sidebar-heading"><div><span className="eyebrow">YOUR BLOG</span><h1>Posts</h1></div><button className="new-post-button" onClick={() => { setPost(blank()); setPreview(false); setMessage(""); }} aria-label="Create a new post">＋</button></div><div className="post-filters">{["all", "published", "drafts"].map((item) => <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}</button>)}</div><div className="sidebar-posts">{loading ? <p className="muted">Loading your posts…</p> : visiblePosts.map((item) => <button key={item.slug} className={`sidebar-post ${post.slug === item.slug ? "selected" : ""}`} onClick={() => choose(item)}><span className={`status-dot ${item.tags.includes("draft") ? "draft" : ""}`} /><span><b>{item.title}</b><small>{item.tags.includes("draft") ? "Draft" : item.date}</small></span></button>)}{!loading && !visiblePosts.length && <p className="muted empty-sidebar">No posts in this view yet.</p>}</div><div className="account-card"><span className="avatar">{name.slice(0, 1).toUpperCase()}</span><div><b>{name}</b><small>@{login}</small></div><form action="/api/auth/logout" method="post"><button type="submit" aria-label="Sign out">↗</button></form></div></aside>
    <section className="editor-main"><header className="editor-toolbar"><span>EDITOR <span className="toolbar-slash">/</span> {post.slug || "NEW POST"}</span><div><a href="/blog" target="_blank">View site ↗</a><button className={`preview-toggle ${preview ? "selected" : ""}`} onClick={() => setPreview(!preview)}>{preview ? "Write" : "Preview"}</button><button className="button button-publish" onClick={() => void save(true)} disabled={saving}>{saving ? "Saving…" : "Publish"}</button></div></header>
      <div className="writing-area">{message && <div className="editor-message">{message}</div>}{preview ? <article className="preview-article"><span className="eyebrow">{post.date}</span><h1>{post.title || "Untitled post"}</h1>{post.description && <p className="article-description">{post.description}</p>}<Markdown source={post.body || "Your post preview will appear here."} /></article> : <><div className="field-group"><input className="title-input" value={post.title} onChange={(event) => setField("title", event.target.value)} placeholder="Give your post a title…" /><input className="description-input" value={post.description} onChange={(event) => setField("description", event.target.value)} placeholder="A short description for the post list" /></div><div className="meta-fields"><label>DATE<input type="date" value={post.date} onChange={(event) => setField("date", event.target.value)} /></label><label>TAGS<input value={post.tags.filter((tag) => tag !== "draft").join(", ")} onChange={(event) => setField("tags", event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean).concat(isDraft ? ["draft"] : []))} placeholder="notes, life" /></label></div><div className="body-label"><span>YOUR STORY <small>Markdown supported</small></span><label className="upload-button">＋ Add image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label></div><textarea className="body-editor" value={post.body} onChange={(event) => setField("body", event.target.value)} placeholder={"Start with a thought…\n\nUse Markdown for headings, links, lists, and images."} spellCheck /></>}
        <footer className="editor-actions"><div>{post.slug && <button className="delete-button" onClick={() => void remove()}>Delete post</button>}</div><div><button className="button button-secondary" onClick={() => void save(false)} disabled={saving}>{isDraft ? "Save draft" : "Save changes"}</button><button className="button button-publish" onClick={() => void save(isDraft ? true : undefined)} disabled={saving}>{isDraft ? "Publish" : "Save & publish"}</button></div></footer>
      </div>
    </section>
  </div>;
}
