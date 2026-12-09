import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type Post = {
  slug: string;
  title: string;
  description: string;
  date: string;
  tags: string[];
  body: string;
};

const contentDir = path.join(process.cwd(), "content", "blog");

function parsePost(slug: string, source: string): Post {
  const match = source.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?([\s\S]*)$/);
  const metadata: Record<string, string> = {};
  for (const line of match?.[1]?.split(/\r?\n/) ?? []) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (pair) metadata[pair[1]] = pair[2].replace(/^['"]|['"]$/g, "");
  }
  return {
    slug,
    title: metadata.title || slug.replace(/-/g, " "),
    description: metadata.description || "",
    date: metadata.date || "",
    tags: (metadata.tags || "").split(",").map((tag) => tag.trim()).filter(Boolean),
    body: match?.[2]?.trim() ?? source.trim(),
  };
}

export async function getPosts(includeDrafts = false): Promise<Post[]> {
  let files: string[];
  try { files = await readdir(contentDir); } catch { return []; }
  const posts = await Promise.all(files.filter((file) => file.endsWith(".md")).map(async (file) => {
    const post = parsePost(file.slice(0, -3), await readFile(path.join(contentDir, file), "utf8"));
    return post;
  }));
  return posts
    .filter((post) => includeDrafts || !post.tags.includes("draft"))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPost(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  try { return parsePost(slug, await readFile(path.join(contentDir, `${slug}.md`), "utf8")); }
  catch { return null; }
}

export function serializePost(post: Omit<Post, "slug">) {
  const quote = (value: string) => JSON.stringify(value);
  const tags = post.tags.map((tag) => tag.trim()).filter(Boolean).join(", ");
  return `---\ntitle: ${quote(post.title)}\ndescription: ${quote(post.description)}\ndate: ${quote(post.date)}\ntags: ${quote(tags)}\n---\n\n${post.body.trim()}\n`;
}

export function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}
