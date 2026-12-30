import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type Post = {
  slug: string;
  title: string;
  date: string;
  draft: boolean;
  body: string;
};

const contentDir = path.join(process.cwd(), "content", "blog");

export function parsePost(slug: string, source: string): Post {
  const match = source.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?([\s\S]*)$/);
  const metadata: Record<string, string> = {};
  for (const line of match?.[1]?.split(/\r?\n/) ?? []) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (pair) {
      const value = pair[2];
      try { metadata[pair[1]] = value.startsWith('"') ? JSON.parse(value) : value.replace(/^'|'$/g, ""); }
      catch { metadata[pair[1]] = value.replace(/^['"]|['"]$/g, ""); }
    }
  }
  return {
    slug,
    title: metadata.title || slug.replace(/-/g, " "),
    date: metadata.date || "",
    draft: metadata.draft === "true",
    body: match?.[2]?.trim() ?? source.trim(),
  };
}

export async function getPosts(includeDrafts = false): Promise<Post[]> {
  let directories: import("node:fs").Dirent[];
  try { directories = await readdir(contentDir, { withFileTypes: true }); } catch { return []; }
  const posts = await Promise.all(directories.filter(entry => entry.isDirectory() && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.name)).map(entry => getPost(entry.name)));
  return posts
    .filter((post): post is Post => post !== null && (includeDrafts || !post.draft))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPost(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  try { return parsePost(slug, await readFile(path.join(contentDir, slug, "index.md"), "utf8")); }
  catch { return null; }
}

export function serializePost(post: Omit<Post, "slug">) {
  const quote = (value: string) => JSON.stringify(value);
  return `---\ntitle: ${quote(post.title)}\ndate: ${quote(post.date)}\ndraft: ${post.draft}\n---\n\n${post.body.trim()}\n`;
}

export function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80).replace(/-$/, "");
}
