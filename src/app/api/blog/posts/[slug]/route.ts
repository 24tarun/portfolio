import { NextResponse } from "next/server";
import { getBlogSession, blogError } from "@/lib/github-cms";
import { SHA } from "@/lib/blog-editor";
import { deleteEditorPost, BlogConflict } from "@/lib/blog-repository";

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getBlogSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { slug } = await params;
  const revision = new URL(request.url).searchParams.get("revision") || "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !SHA.test(revision)) return NextResponse.json({ error: "Reload the post before deleting." }, { status: 400 });
  try {
    await deleteEditorPost(session, slug, revision);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof BlogConflict) return NextResponse.json({ error: error.message }, { status: 409 });
    const result = blogError(error); return NextResponse.json({ error: result.error }, { status: result.status });
  }
}
