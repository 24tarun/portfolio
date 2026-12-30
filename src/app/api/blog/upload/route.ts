import { NextResponse } from "next/server";
import { getBlogSession, githubApi, repoConfig, blogError } from "@/lib/github-cms";
import { IMAGE_LIMIT, IMAGE_PATH, IMAGE_TYPES, PDF_LIMIT } from "@/lib/blog-editor";

function validImage(bytes: Buffer, type: string) {
  if (type === "application/pdf") return bytes.toString("ascii", 0, 5) === "%PDF-";
  if (type === "image/jpeg") return bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (type === "image/webp") return bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (type === "image/gif") return /^GIF8[79]a$/.test(bytes.toString("ascii", 0, 6));
  if (type === "image/avif") return bytes.toString("ascii", 4, 8) === "ftyp" && /avif|avis/.test(bytes.toString("ascii", 8, 40));
  return false;
}

export async function POST(request: Request) {
  const session = await getBlogSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  try {
    const form = await request.formData();
    const file = form.get("file");
    const path = form.get("path");
    if (!(file instanceof File) || typeof path !== "string" || !IMAGE_PATH.test(path)) return NextResponse.json({ error: "Choose a file and a valid attachment path." }, { status: 400 });
    if (!file.size || file.size > (file.type === "application/pdf" ? PDF_LIMIT : IMAGE_LIMIT)) return NextResponse.json({ error: "Images must be at most 3 MiB after optimization and PDFs at most 4 MiB." }, { status: 413 });
    const extension = file.type === "application/pdf" ? "pdf" : IMAGE_TYPES[file.type];
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!extension || !path.endsWith("." + extension) || !validImage(bytes, file.type)) return NextResponse.json({ error: "Use a valid JPEG, PNG, WebP, GIF, AVIF or PDF file." }, { status: 415 });
    const { owner, repo } = repoConfig();
    // A blob alone does not modify the published branch. Save attaches it to a commit.
    const result = await githubApi<{ sha: string }>(session, `/repos/${owner}/${repo}/git/blobs`, {
      method: "POST", body: JSON.stringify({ content: bytes.toString("base64"), encoding: "base64" }),
    });
    return NextResponse.json({ path, sha: result.sha });
  } catch (error) {
    const result = blogError(error); return NextResponse.json({ error: result.error }, { status: result.status });
  }
}
