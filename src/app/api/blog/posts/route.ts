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
  const input = await request.json() as { title?: string; description?: string; date?: string; tags?: string[]; body?: string; slug?: string };
  const title = input.title?.trim();
  const slug = input.slug ? slugify(input.slug) : slugify(title || "");
  if (!title || !slug || !input.body?.trim()) return NextResponse.json({ error: "Title and post body are required." }, { status: 400 });
  if (input.body.length > 200_000) return NextResponse.json({ error: "Post body must be under 200 KB." }, { status: 413 });
  const { owner, repo, branch } = repoConfig();
  const path = `content/blog/${slug}.md`;
  let sha: string | undefined;
  try {
    const existing = await githubApi<{ sha: string }>(session, `/repos/${owner}/${repo}/contents/${path}?ref=${branch}`);
    sha = existing.sha;
  } catch { /* a missing file is a new post */ }
  const content = serializePost({ title, description: input.description?.trim() || "", date: input.date || new Date().toISOString().slice(0, 10), tags: input.tags || [], body: input.body });
  const result = await githubApi<{ content: { path: string; sha: string; html_url: string } }>(session, `/repos/${owner}/${repo}/contents/${path}`, {
    method: "PUT", body: JSON.stringify({ message: `${sha ? "Update" : "Add"} blog post: ${title}`, content: Buffer.from(content).toString("base64"), branch, ...(sha ? { sha } : {}) }),
  });
  return NextResponse.json({ slug, ...result.content }, { status: 201 });
}
