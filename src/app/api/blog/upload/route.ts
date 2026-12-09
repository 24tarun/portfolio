import { NextResponse } from "next/server";
import { getBlogSession, githubApi, repoConfig } from "@/lib/github-cms";
import { randomBytes } from "node:crypto";

export async function POST(request: Request) {
  const session = await getBlogSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  if (file.size > 25 * 1024 * 1024) return NextResponse.json({ error: "Images must be under 25 MiB." }, { status: 413 });
  const allowedTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
  const extension = allowedTypes[file.type];
  if (!extension) return NextResponse.json({ error: "Use a JPEG, PNG, WebP, GIF, or AVIF image." }, { status: 415 });
  const name = `${Date.now()}-${randomBytes(4).toString("hex")}.${extension}`;
  const path = `public/uploads/${name}`;
  const { owner, repo, branch } = repoConfig();
  await githubApi(session, `/repos/${owner}/${repo}/contents/${path}`, {
    method: "PUT", body: JSON.stringify({ message: `Upload blog image: ${name}`, content: Buffer.from(await file.arrayBuffer()).toString("base64"), branch }),
  });
  return NextResponse.json({ url: `/uploads/${name}`, markdown: `![${file.name.replace(/\.[^.]+$/, "")}](/uploads/${name})` });
}
