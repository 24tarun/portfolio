import { NextResponse } from "next/server";
import { getBlogSession, githubApi, repoConfig } from "@/lib/github-cms";
import { getPosts, serializePost, slugify } from "@/lib/blog";

export async function GET() {
  const session = await getBlogSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  return NextResponse.json(await getPosts(true));
}

export async function POST(request: Request) {
  const session = await getBlogSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const input = await request.json() as { title?: string; date?: string; draft?: boolean; body?: string; slug?: string };
  const title = input.title?.trim();
  const oldSlug = input.slug ? slugify(input.slug) : "";
  const slug = slugify(title || "");
  if (!title || !slug || !input.body?.trim()) return NextResponse.json({ error: "Title and post body are required." }, { status: 400 });
  if (input.body.length > 200_000) return NextResponse.json({ error: "Post body must be under 200 KB." }, { status: 413 });
  const { owner, repo, branch } = repoConfig();
  const path = `content/blog/${slug}.md`;
  let sha: string | undefined;
  let oldSha: string | undefined;
  if (oldSlug && oldSlug !== slug) {
    try {
      await githubApi(session, `/repos/${owner}/${repo}/contents/${path}?ref=${branch}`);
      return NextResponse.json({ error: "Another post already uses this title and URL." }, { status: 409 });
    } catch { /* the title-based URL is available */ }
    try {
      const oldFile = await githubApi<{ sha: string }>(session, `/repos/${owner}/${repo}/contents/content/blog/${oldSlug}.md?ref=${branch}`);
      oldSha = oldFile.sha;
    } catch { /* the post may already have been renamed */ }
  } else {
    try {
      const existing = await githubApi<{ sha: string }>(session, `/repos/${owner}/${repo}/contents/${path}?ref=${branch}`);
      sha = existing.sha;
    } catch { /* a missing file is a new post */ }
  }
  const content = serializePost({ title, date: input.date || new Date().toISOString().slice(0, 10), draft: Boolean(input.draft), body: input.body });
  const result = await githubApi<{ content: { path: string; sha: string; html_url: string } }>(session, `/repos/${owner}/${repo}/contents/${path}`, {
    method: "PUT", body: JSON.stringify({ message: `${sha ? "Update" : "Add"} blog post: ${title}`, content: Buffer.from(content).toString("base64"), branch, ...(sha ? { sha } : {}) }),
  });
  if (oldSha && oldSlug !== slug) {
    await githubApi(session, `/repos/${owner}/${repo}/contents/content/blog/${oldSlug}.md`, {
      method: "DELETE", body: JSON.stringify({ message: `Rename blog post URL: ${oldSlug} to ${slug}`, sha: oldSha, branch }),
    });
  }
  return NextResponse.json({ slug, ...result.content }, { status: 201 });
}
