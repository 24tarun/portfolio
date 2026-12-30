import { NextResponse } from "next/server";
import { getBlogSession, blogError } from "@/lib/github-cms";
import { slugify } from "@/lib/blog";
import { IMAGE_PATH, SHA, referencedImages, validDate, type StagedImage } from "@/lib/blog-editor";
import { listEditorPosts, saveEditorPost, BlogConflict } from "@/lib/blog-repository";

export const dynamic = "force-dynamic";
export async function GET() {
  const session = await getBlogSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  try { return NextResponse.json(await listEditorPosts(session)); }
  catch (error) { const result = blogError(error); return NextResponse.json({ error: result.error }, { status: result.status }); }
}

export async function POST(request: Request) {
  const session = await getBlogSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  try {
    const input = await request.json() as { title?: string; date?: string; draft?: boolean; body?: string; slug?: string; urlSlug?: string; revision?: string; images?: StagedImage[] };
    const title = typeof input.title === "string" ? input.title.trim() : "";
    const oldSlug = typeof input.slug === "string" ? input.slug : "";
    const slug = slugify(input.urlSlug || oldSlug || title);
    const date = input.date || "";
    if (!title || title.length > 200 || !slug || typeof input.body !== "string" || (!input.draft && !input.body.trim()) || !validDate(date) || (oldSlug && (slugify(oldSlug) !== oldSlug || !SHA.test(input.revision || "")))) {
      return NextResponse.json({ error: "Enter a valid title, date, URL and post body. Reload existing posts before editing." }, { status: 400 });
    }
    if (input.body.length > 200_000) return NextResponse.json({ error: "Post body must be under 200 KB." }, { status: 413 });
    const referenced = referencedImages(input.body);
    const images = input.images || [];
    if (!Array.isArray(images) || images.length > 100 || images.some(image => !image || !IMAGE_PATH.test(image.path) || !SHA.test(image.sha) || !referenced.has(image.path)) || new Set(images.map(image => image.path)).size !== images.length) {
      return NextResponse.json({ error: "Invalid image attachments. Reattach the images and try again." }, { status: 400 });
    }
    const result = await saveEditorPost(session, { slug, title, date, draft: Boolean(input.draft), body: input.body }, oldSlug, input.revision, images);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof BlogConflict) return NextResponse.json({ error: error.message }, { status: 409 });
    const result = blogError(error); return NextResponse.json({ error: result.error }, { status: result.status });
  }
}
