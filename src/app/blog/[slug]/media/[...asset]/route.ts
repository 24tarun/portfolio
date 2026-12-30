import { readFile } from "node:fs/promises";
import path from "node:path";
import { getPost } from "@/lib/blog";
import { ASSET_TYPES, POST_ASSET, POST_SLUG, assetPath } from "@/lib/blog-assets";
import { getBlogSession } from "@/lib/github-cms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; asset: string[] }> }) {
  const { slug, asset } = await params;
  if (!POST_SLUG.test(slug) || asset.length !== 2) return new Response("Not found", { status: 404 });
  const relative = "./" + asset.join("/");
  if (!POST_ASSET.test(relative)) return new Response("Not found", { status: 404 });
  const post = await getPost(slug);
  if (!post || (post.draft && !await getBlogSession())) return new Response("Not found", { status: 404 });
  try {
    const bytes = await readFile(path.join(process.cwd(), assetPath(slug, relative)));
    const extension = path.extname(relative).slice(1).toLowerCase();
    return new Response(new Uint8Array(bytes), { headers: {
      "Content-Type": ASSET_TYPES[extension], "Content-Length": String(bytes.length),
      "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff",
      "Cache-Control": post.draft ? "private, no-store" : "public, max-age=3600",
    } });
  } catch { return new Response("Not found", { status: 404 }); }
}
