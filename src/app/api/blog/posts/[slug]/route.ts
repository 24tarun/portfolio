import { NextResponse } from "next/server";
import { getBlogSession, githubApi, repoConfig } from "@/lib/github-cms";

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getBlogSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return NextResponse.json({ error: "Invalid slug." }, { status: 400 });
  const { owner, repo, branch } = repoConfig();
  const path = `content/blog/${slug}.md`;
  const file = await githubApi<{ sha: string }>(session, `/repos/${owner}/${repo}/contents/${path}?ref=${branch}`);
  await githubApi(session, `/repos/${owner}/${repo}/contents/${path}`, { method: "DELETE", body: JSON.stringify({ message: `Delete blog post: ${slug}`, sha: file.sha, branch }) });
  return NextResponse.json({ ok: true });
}
