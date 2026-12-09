"use client";

import { useEffect, useState } from "react";
import type { Post } from "@/lib/blog";

type Mode = "new" | "edit" | "draft";
const blank = (): Post => ({ slug: "", title: "", description: "", date: new Date().toISOString().slice(0, 10), tags: [], body: "" });

export function AdminEditor({ login, name }: { login: string; name: string }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [post, setPost] = useState<Post>(blank);
  const [mode, setMode] = useState<Mode>("new");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [hasSelection, setHasSelection] = useState(false);

  async function refresh() {
    const response = await fetch("/api/blog/posts", { cache: "no-store" });
    if (response.ok) setPosts(await response.json() as Post[]);
  }
  useEffect(() => { void refresh(); }, []);
  function chooseMode(next: Mode) {
    setMode(next); setMessage(""); setHasSelection(false);
    if (next === "new") setPost(blank());
  }
  function selectPost(item: Post) { setPost({ ...item, tags: [...item.tags] }); setHasSelection(true); setMessage(""); }
  async function save(asDraft: boolean) {
    if (!post.title.trim() || !post.body.trim()) { setMessage("Enter a title and body first."); return; }
    setSaving(true); setMessage("");
    const tags = post.tags.filter((tag) => tag !== "draft");
    if (asDraft) tags.push("draft");
    const response = await fetch("/api/blog/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...post, tags }) });
    const result = await response.json() as { error?: string; slug?: string };
    setSaving(false);
    if (!response.ok) { setMessage(result.error || "Save failed."); return; }
    setPost((current) => ({ ...current, slug: result.slug || current.slug, tags }));
    setHasSelection(true);
    setMessage("Saved. The site updates after deployment.");
    await refresh();
  }
  async function upload(file?: File) {
    if (!file) return;
    setSaving(true); setMessage("Uploading image…");
    const form = new FormData(); form.set("file", file);
    const response = await fetch("/api/blog/upload", { method: "POST", body: form });
    const result = await response.json() as { error?: string; markdown?: string };
    setSaving(false);
    if (!response.ok) { setMessage(result.error || "Upload failed."); return; }
    setPost((current) => ({ ...current, body: `${current.body}${current.body.endsWith("\n") ? "" : "\n"}\n${result.markdown}\n` }));
    setMessage("Image attached.");
  }
  async function remove() {
    if (!post.slug || !window.confirm(`Delete “${post.title}”?`)) return;
    const response = await fetch(`/api/blog/posts/${post.slug}`, { method: "DELETE" });
    if (!response.ok) { setMessage("Delete failed."); return; }
    setPost(blank()); setHasSelection(false); setMessage("Deleted."); await refresh();
  }

  const visible = posts.filter((item) => mode === "draft" ? item.tags.includes("draft") : !item.tags.includes("draft"));
  const isDraft = post.tags.includes("draft");
  return <main className="admin-editor page-shell">
    <header className="site-header"><a className="site-name" href="/">Tarun Hariharan</a><nav><span>{name} (@{login})</span><form action="/api/auth/logout" method="post"><button type="submit" className="text-button">Sign out</button></form></nav></header>
    <div className="editor-workspace">
    <fieldset className="editor-mode"><legend>Posts</legend>
      <label><input type="radio" name="mode" checked={mode === "new"} onChange={() => chooseMode("new")} /> New</label>
      <label><input type="radio" name="mode" checked={mode === "edit"} onChange={() => chooseMode("edit")} /> Edit</label>
      <label><input type="radio" name="mode" checked={mode === "draft"} onChange={() => chooseMode("draft")} /> Draft</label>
    </fieldset>
    <div className="editor-work-area">{(mode !== "new" && !hasSelection) ? <ul className="project-list editor-post-list">{visible.map((item) => <li key={item.slug}><time>{item.date}</time><button className="post-select" onClick={() => selectPost(item)}>{item.title}</button></li>)}</ul> : <section className="simple-editor">
      <label className="simple-field">Title<input value={post.title} onChange={(event) => setPost({ ...post, title: event.target.value })} /></label>
      <label className="simple-field">Body<textarea value={post.body} onChange={(event) => setPost({ ...post, body: event.target.value })} /></label>
      <label className="simple-field attach-image">Attach image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={saving} onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
      {message && <p className="editor-message">{message}</p>}
      <div className="simple-editor-actions">
        {post.slug && <button className="text-button" onClick={() => void remove()}>Delete</button>}
        <button className="text-button" disabled={saving} onClick={() => void save(true)}>Save draft</button>
        <button className="text-button" disabled={saving} onClick={() => void save(false)}>{saving ? "Saving…" : isDraft ? "Publish" : post.slug ? "Save changes" : "Publish"}</button>
      </div>
    </section>}</div>
    </div>
  </main>;
}
