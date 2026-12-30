"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type ClipboardEvent, type KeyboardEvent } from "react";
import { assetUrl } from "@/lib/blog-assets";
import { Markdown } from "./markdown";
import { IMAGE_ACCEPT, imageMarkdown, insertAt, localDate, referencedImages, validDate, type EditorPost, type PendingImage, type StagedImage } from "@/lib/blog-editor";
import { caretAtPoint, prepareImage, recover, storeRecovery } from "@/lib/editor-browser";

type Filter = "all" | "published" | "drafts";
type View = "write" | "split" | "preview";
const blank = (): EditorPost => ({ slug: "", title: "", date: localDate(), draft: true, body: "" });
const slugify = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80).replace(/-$/, "");
const errorText = (error: unknown) => error instanceof Error ? error.message : "Something went wrong. Please try again.";
async function readResponse<T>(response: Response): Promise<T> {
  const value = await response.json().catch(() => null);
  if (!response.ok) throw new Error(value?.error || `Request failed (${response.status}). Try again.`);
  return value as T;
}

export function AdminEditor({ login, name }: { login: string; name: string }) {
  const [posts, setPosts] = useState<EditorPost[]>([]);
  const [post, setPost] = useState<EditorPost>(blank);
  const [urlSlug, setUrlSlug] = useState("");
  const [images, setImages] = useState<PendingImage[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("split");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [ready, setReady] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [sidebar, setSidebar] = useState(true);
  const editor = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const selection = useRef({ start: 0, end: 0 });
  const busyRef = useRef(false);
  const saveRef = useRef<(draft: boolean) => Promise<void>>(async () => {});
  const recoveryQueue = useRef(Promise.resolve());
  const committedImages = useRef(new Set<string>());
  const latestImage = useRef<string | null>(null);
  const previewPane = useRef<HTMLDivElement>(null);

  async function refresh() {
    setLoading(true); setListError("");
    try { setPosts(await readResponse<EditorPost[]>(await fetch("/api/blog/posts", { cache: "no-store" }))); }
    catch (error) { setListError(errorText(error)); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    let active = true;
    void refresh();
    recover(login).then(value => {
      if (!active || !value) return;
      // Recover images queued before the per-post folder migration.
      let body = value.post.body;
      const recovered = value.images.map(image => {
        if (!/^\/uploads\/[a-f0-9-]{36}\.(jpg|png|webp|gif|avif)$/.test(image.path)) return image;
        const relative = "./images/" + image.path.split("/").pop();
        body = body.replaceAll("(" + image.path + ")", "(" + relative + ")");
        return { ...image, path: relative };
      });
      setPost({ ...value.post, body }); setUrlSlug(value.urlSlug); setImages(recovered);
      setDirty(true); setMessage("Recovered unsaved work from this browser.");
    }).catch(() => { if (active) setRecoveryError("Local recovery is unavailable in this browser."); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [login]);

  useEffect(() => {
    if (!ready) return;
    const data = dirty ? { post, urlSlug, images } : null;
    recoveryQueue.current = recoveryQueue.current.catch(() => {}).then(() => storeRecovery(login, data)).catch(() => {
      setRecoveryError("Could not store a local recovery copy. Keep this tab open until you save.");
    });
  }, [ready, dirty, post, urlSlug, images, login]);

  useEffect(() => {
    const urls = Object.fromEntries(images.map(image => [image.path, URL.createObjectURL(image.blob)]));
    setPreviews(urls);
    return () => Object.values(urls).forEach(url => URL.revokeObjectURL(url));
  }, [images]);

  useEffect(() => {
    const path = latestImage.current;
    if (!path || !previews[path] || !previewPane.current) return;
    const image = Array.from(previewPane.current.querySelectorAll("img")).find(item => item.getAttribute("src") === previews[path]);
    if (image) {
      const pane = previewPane.current;
      pane.scrollTop += image.getBoundingClientRect().top - pane.getBoundingClientRect().top - 16;
      latestImage.current = null;
    }
  }, [previews, view]);

  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  useEffect(() => {
    const shortcut = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault(); if (!busyRef.current && ready) void saveRef.current(post.draft);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [ready, post.draft]);

  function update(patch: Partial<EditorPost>) { setPost(current => ({ ...current, ...patch })); setDirty(true); setMessage(""); }
  function canSwitch() { return !busyRef.current && (!dirty || window.confirm("Discard your unsaved changes and open another post?")); }
  function open(item: EditorPost) {
    if (!canSwitch()) return;
    committedImages.current.clear();
    setPost({ ...item }); setUrlSlug(item.slug); setImages([]); setDirty(false); setMessage("");
    selection.current = { start: 0, end: 0 };
  }
  function newPost() { open(blank()); }
  function trackSelection() {
    if (editor.current) selection.current = { start: editor.current.selectionStart, end: editor.current.selectionEnd };
  }
  function restoreCaret(caret: number, end = caret) {
    selection.current = { start: caret, end };
    requestAnimationFrame(() => { editor.current?.focus(); editor.current?.setSelectionRange(caret, end); });
  }
  function insert(text: string, block = false, range = selection.current) {
    const result = insertAt(post.body, range.start, range.end, text, block);
    update({ body: result.body }); restoreCaret(result.caret);
  }
  function format(before: string, after = "", example = "text") {
    const { start, end } = selection.current;
    const chosen = post.body.slice(start, end) || example;
    const result = insertAt(post.body, start, end, before + chosen + after);
    update({ body: result.body }); restoreCaret(start + before.length, start + before.length + chosen.length);
  }
  function formatBlock(prefix: string, example: string) {
    const { start, end } = selection.current;
    const chosen = post.body.slice(start, end) || example;
    insert(chosen.split("\n").map(line => prefix + line).join("\n"), true);
  }
  async function attach(files: File[], range = selection.current) {
    if (!files.length || busyRef.current || !ready) return;
    busyRef.current = true; setBusy("Preparing attachments…"); setMessage("");
    const added: PendingImage[] = [];
    const errors: string[] = [];
    try {
      for (const file of files) {
        try { added.push(await prepareImage(file)); }
        catch (error) { errors.push(errorText(error)); }
      }
      if (added.length) {
        latestImage.current = added[0].path;
        setImages(current => [...current, ...added]);
        insert(added.map(image => imageMarkdown(image.name, image.path)).join("\n\n"), true, range);
        if (view === "write") setView("split");
      }
      setMessage([added.length ? `${added.length} attachment${added.length === 1 ? "" : "s"} ready. Uploads happen when you save.` : "", ...errors].filter(Boolean).join(" "));
    } finally { busyRef.current = false; setBusy(""); }
  }
  function drop(event: DragEvent<HTMLTextAreaElement>) {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault(); setDragging(false);
    const index = caretAtPoint(event.currentTarget, event.clientX, event.clientY);
    void attach(Array.from(event.dataTransfer.files), { start: index, end: index });
  }
  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData.files).filter(file => file.type.startsWith("image/"));
    if (!files.length) return;
    event.preventDefault(); trackSelection(); void attach(files);
  }
  function onEditorKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && ["b", "i"].includes(event.key.toLowerCase())) {
      event.preventDefault(); trackSelection(); const marker = event.key.toLowerCase() === "b" ? "**" : "*"; format(marker, marker);
    }
  }

  async function save(asDraft: boolean) {
    if (busyRef.current || !ready) return;
    const target = slugify(urlSlug || post.slug || post.title);
    if (post.body.length > 200_000) { setMessage("Post body must be under 200 KB."); return; }
    if (!post.title.trim() || !target || !validDate(post.date) || (!asDraft && !post.body.trim())) {
      setMessage("Enter a title, valid date and URL. Published posts also need a body."); return;
    }
    busyRef.current = true; setBusy("Saving…"); setMessage("");
    const referenced = referencedImages(post.body);
    const attachments = images.filter(image => referenced.has(image.path) && !committedImages.current.has(image.path));
    try {
      const staged: StagedImage[] = [];
      for (let i = 0; i < attachments.length; i++) {
        const image = attachments[i];
        setBusy(`Uploading attachment ${i + 1} of ${attachments.length}…`);
        const form = new FormData(); form.set("path", image.path); form.set("file", image.blob, image.name);
        staged.push(await readResponse<StagedImage>(await fetch("/api/blog/upload", { method: "POST", body: form })));
      }
      setBusy("Committing post…");
      const saved = await readResponse<EditorPost & { commit: string }>(await fetch("/api/blog/posts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...post, urlSlug: target, draft: asDraft, images: staged }),
      }));
      staged.forEach(image => committedImages.current.add(image.path));
      setPost(saved); setUrlSlug(saved.slug); setDirty(false);
      // Keep local previews until deployment has served the new images or another post is opened.
      setImages(current => current.filter(image => referenced.has(image.path)));
      setMessage(asDraft ? "Draft saved to GitHub." : "Saved to GitHub. Your live post will update after deployment.");
      setPosts(current => [saved, ...current.filter(item => item.slug !== post.slug && item.slug !== saved.slug)].sort((a,b) => b.date.localeCompare(a.date)));
      void refresh();
    } catch (error) { setMessage(errorText(error)); }
    finally { busyRef.current = false; setBusy(""); }
  }
  saveRef.current = save;
  async function remove() {
    if (!post.slug || !post.revision || busyRef.current || !window.confirm(`Delete “${post.title}” and its attachments from the website?`)) return;
    busyRef.current = true; setBusy("Deleting…"); setMessage("");
    try {
      await readResponse(await fetch(`/api/blog/posts/${post.slug}?revision=${post.revision}`, { method: "DELETE" }));
      setPosts(current => current.filter(item => item.slug !== post.slug));
      committedImages.current.clear();
      setPost(blank()); setUrlSlug(""); setImages([]); setDirty(false); setMessage("Post deleted. The website updates after deployment.");
      void refresh();
    } catch (error) { setMessage(errorText(error)); }
    finally { busyRef.current = false; setBusy(""); }
  }

  const visible = posts.filter(item => (filter === "all" || (filter === "drafts" ? item.draft : !item.draft)) && `${item.title} ${item.slug} ${item.date} ${item.body}`.toLowerCase().includes(query.toLowerCase()));
  const pendingCount = images.filter(image => referencedImages(post.body).has(image.path) && !committedImages.current.has(image.path)).length;
  const disabled = Boolean(busy) || !ready;
  const wordCount = post.body.trim() ? post.body.trim().split(/\s+/).length : 0;

  return <main className="admin-editor page-shell">
    <header className="site-header studio-header">
      <div><a className="site-name" href="/">Tarun Hariharan</a><nav><a href="/">View website</a><span>{name} (@{login})</span></nav></div>
      <form action="/api/auth/logout" method="post" onSubmit={event => { if (dirty && !window.confirm("Sign out? Unsaved work stays in this browser.")) event.preventDefault(); }}><button type="submit" className="text-button" disabled={Boolean(busy)}>Sign out</button></form>
    </header>
    <div className="studio-shell">
      <aside className={`studio-sidebar ${sidebar ? "" : "studio-sidebar-hidden"}`} aria-label="Posts">
        <div className="studio-sidebar-top"><h2>Posts</h2><button className="studio-button" disabled={disabled} onClick={newPost}>+ New post</button></div>
        <input aria-label="Search posts" className="studio-input" placeholder="Search posts…" value={query} onChange={event => setQuery(event.target.value)} />
        <div className="studio-filter" aria-label="Filter posts">{(["all", "published", "drafts"] as const).map(item => <button key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item === "all" ? "All" : item === "published" ? "Published" : "Drafts"}</button>)}</div>
        {listError && <p className="studio-muted" role="alert">{listError} <button className="text-button" onClick={() => void refresh()}>Retry</button></p>}
        {loading && <p className="studio-muted">Loading posts…</p>}
        {!loading && !visible.length && <p className="studio-muted">No matching posts.</p>}
        <ul className="studio-posts">{visible.map(item => <li key={item.slug}><button disabled={disabled} aria-current={item.slug === post.slug ? "true" : undefined} onClick={() => open(item)}><span>{item.title}</span><small>{item.date}{item.draft ? " · Draft" : ""}</small></button></li>)}</ul>
      </aside>
      <section className="studio-main" aria-label="Post editor">
        <div className="studio-topbar">
          <button className="text-button" aria-expanded={sidebar} onClick={() => setSidebar(value => !value)}>{sidebar ? "Hide posts" : "Show posts"}</button>
          <span className="studio-muted">{busy || (dirty ? "Unsaved changes" : post.slug ? post.draft ? "Saved draft" : "Published" : "New post")}</span>
          {post.slug && !post.draft && <a href={`/blog/${post.slug}`} target="_blank" rel="noreferrer">View live ↗</a>}
        </div>
        <label className="studio-label">Title<input className="studio-input studio-title" value={post.title} disabled={disabled} placeholder="Give your post a title" maxLength={200} onChange={event => update({ title: event.target.value })} /></label>
        <div className="studio-meta">
          <label className="studio-label">Date<input className="studio-input" type="date" disabled={disabled} value={post.date} onChange={event => update({ date: event.target.value })} /></label>
          <label className="studio-label">Post URL
            <div className="studio-url"><span>/blog/</span><input className="studio-input" aria-label="Post URL slug" disabled={disabled} placeholder={slugify(post.title) || "post-title"} value={urlSlug} onChange={event => { setUrlSlug(event.target.value); setDirty(true); }} onBlur={() => setUrlSlug(current => slugify(current))} /></div>
          </label>
        </div>
        {post.slug && urlSlug && slugify(urlSlug) !== post.slug && <p className="studio-muted">Changing the URL will replace the old link when you save.</p>}
        <div className="studio-toolbar">
          <div className="studio-format" role="group" aria-label="Markdown formatting">
            {([{ label: "Bold", text: "B", action: () => format("**", "**") }, { label: "Italic", text: "I", action: () => format("*", "*") }, { label: "Heading", text: "H2", action: () => formatBlock("## ", "Heading") }, { label: "List", text: "• List", action: () => formatBlock("- ", "List item") }, { label: "Quote", text: "❝", action: () => formatBlock("> ", "Quote") }, { label: "Code", text: "`code`", action: () => format("`", "`", "code") }, { label: "Link", text: "Link", action: () => format("[", "](https://)", "link text") }]).map(item => <button key={item.label} aria-label={item.label} title={item.label} disabled={disabled || view === "preview"} onMouseDown={event => event.preventDefault()} onClick={item.action}>{item.text}</button>)}
            <button disabled={disabled || view === "preview"} onMouseDown={event => event.preventDefault()} onClick={() => { trackSelection(); picker.current?.click(); }}>+ Image / PDF</button>
            <input ref={picker} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={(event: ChangeEvent<HTMLInputElement>) => { void attach(Array.from(event.currentTarget.files || [])); event.currentTarget.value = ""; }} />
          </div>
          <div className="studio-view" role="group" aria-label="Editor view">{(["write", "split", "preview"] as const).map(item => <button key={item} aria-pressed={view === item} className={view === item ? "active" : ""} onClick={() => setView(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}</div>
        </div>
        <div className={`studio-panes view-${view}`}>
          <div className={`studio-source ${view === "preview" ? "studio-pane-hidden" : ""} ${dragging ? "dragging" : ""}`}>
            <textarea aria-label="Post body (Markdown)" ref={editor} spellCheck value={post.body} disabled={disabled} placeholder="Start writing here…" onChange={event => { update({ body: event.target.value }); trackSelection(); }} onSelect={trackSelection} onClick={trackSelection} onKeyUp={trackSelection} onKeyDown={onEditorKey} onPaste={paste}
              onDragOver={event => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; setDragging(true); } }} onDragLeave={() => setDragging(false)} onDrop={drop} />
            <p className="studio-hint">Drop images or PDFs into the text, paste images from your clipboard, or use + Image / PDF. Files upload when you save.</p>
          </div>
          {view !== "write" && <div ref={previewPane} className="studio-preview" aria-label="Post preview"><div className="studio-preview-inner"><h1>{post.title || "Untitled post"}</h1><time>{post.date}</time><Markdown source={post.body} resolveImage={url => previews[url] || assetUrl(post.slug, url)} />{!post.body && <p className="studio-muted">Your preview will appear here.</p>}</div></div>}
        </div>
        <div className="studio-status"><span>{wordCount} words · {wordCount ? Math.max(1, Math.ceil(wordCount / 220)) : 0} min read{dirty && pendingCount ? ` · ${pendingCount} attached file${pendingCount === 1 ? "" : "s"}` : ""}</span><span>{ready && dirty && !recoveryError ? "Recovery copy on this device" : ""}</span></div>
        {recoveryError && <p className="studio-muted" role="status">{recoveryError}</p>}
        {message && <p className="studio-message" role="status">{message}</p>}
        <div className="studio-actions">
          {post.slug && <button className="text-button studio-delete" disabled={disabled} onClick={() => void remove()}>Delete post</button>}
          <button className="text-button" disabled={disabled || !post.body} onClick={() => { void navigator.clipboard.writeText(post.body).then(() => setMessage("Markdown copied.")).catch(() => setMessage("Could not copy Markdown. Select the text in Write view instead.")); }}>Copy Markdown</button>
          <span className="studio-muted studio-shortcut">⌘/Ctrl + S to save</span>
          <button className="studio-button" disabled={disabled} onClick={() => void save(true)}>Save draft</button>
          <button className="studio-button primary" disabled={disabled} onClick={() => void save(false)}>{busy || (post.slug && !post.draft ? "Save changes" : "Publish")}</button>
        </div>
      </section>
    </div>
  </main>;
}
