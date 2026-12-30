import { githubApi, repoConfig, type BlogSession } from "./github-cms";
import { parsePost, serializePost, type Post } from "./blog";
import { type EditorPost, type StagedImage } from "./blog-editor";
import { assetPath, postFolder, postPath, referencedAssets } from "./blog-assets";

type Entry = { path: string; type: string; mode: string; sha: string };
type Tree = { sha: string; truncated: boolean; tree: Entry[] };
export class BlogConflict extends Error {}

export async function readHead(session: BlogSession) {
  const { owner, repo, branch } = repoConfig();
  const base = `/repos/${owner}/${repo}`;
  const ref = await githubApi<{ object: { sha: string } }>(session, `${base}/git/ref/heads/${branch.split("/").map(encodeURIComponent).join("/")}`);
  const head = ref.object.sha;
  const commit = await githubApi<{ tree: { sha: string } }>(session, `${base}/git/commits/${head}`);
  const tree = await githubApi<Tree>(session, `${base}/git/trees/${commit.tree.sha}?recursive=1`);
  if (tree.truncated) throw new Error("Repository tree is incomplete.");
  return { base, head, branch, tree };
}
type Head = Awaited<ReturnType<typeof readHead>>;
type Change = { path: string; mode: "100644"; type: "blob"; sha: string | null };

async function blobText(session: BlogSession, base: string, sha: string) {
  const blob = await githubApi<{ content: string; encoding: string }>(session, `${base}/git/blobs/${sha}`);
  if (blob.encoding !== "base64") throw new Error("Unexpected blob encoding.");
  return Buffer.from(blob.content, "base64").toString("utf8");
}

export async function listEditorPosts(session: BlogSession): Promise<EditorPost[]> {
  const { base, tree } = await readHead(session);
  const files = tree.tree.filter(item => item.type === "blob" && /^content\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*\/index\.md$/.test(item.path));
  const posts = await Promise.all(files.map(async file => ({
    ...parsePost(file.path.slice("content/blog/".length, -"/index.md".length), await blobText(session, base, file.sha)), revision: file.sha,
  })));
  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

async function commitChanges(session: BlogSession, state: Head, changes: Change[], message: string) {
  const tree = await githubApi<{ sha: string }>(session, `${state.base}/git/trees`, {
    method: "POST", body: JSON.stringify({ base_tree: state.tree.sha, tree: changes }),
  });
  const commit = await githubApi<{ sha: string }>(session, `${state.base}/git/commits`, {
    method: "POST", body: JSON.stringify({ message, tree: tree.sha, parents: [state.head] }),
  });
  await githubApi(session, `${state.base}/git/refs/heads/${state.branch.split("/").map(encodeURIComponent).join("/")}`, {
    method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }),
  });
  return commit.sha;
}

export function validatePostTarget(entries: Entry[], oldSlug: string, slug: string, revision?: string) {
  const files = new Map(entries.filter(item => item.type === "blob").map(item => [item.path, item.sha]));
  if (oldSlug && (!revision || files.get(postPath(oldSlug)) !== revision)) throw new BlogConflict("This post changed on GitHub since you opened it. Reload before saving; your local copy is recoverable.");
  if ((!oldSlug || oldSlug !== slug) && [...files.keys()].some(path => path.startsWith(postFolder(slug)))) throw new BlogConflict("A post already uses this URL. Choose a different URL.");
  return files;
}

export async function saveEditorPost(session: BlogSession, post: Post, oldSlug: string, revision: string | undefined, images: StagedImage[]) {
  const state = await readHead(session);
  const files = validatePostTarget(state.tree.tree, oldSlug, post.slug, revision);
  const changes: Change[] = [];
  const existingAssets = new Map<string, string>();
  if (oldSlug) for (const [path, sha] of files) {
    if (path.startsWith(postFolder(oldSlug)) && path !== postPath(oldSlug)) {
      const relative = path.slice(postFolder(oldSlug).length);
      existingAssets.set("./" + relative, sha);
      if (oldSlug !== post.slug) {
        changes.push({ path: postFolder(post.slug) + relative, mode: "100644", type: "blob", sha });
        changes.push({ path, mode: "100644", type: "blob", sha: null });
      }
    }
  }
  for (const image of images) {
    const old = existingAssets.get(image.path);
    if (old && old !== image.sha) throw new BlogConflict("An attachment URL already exists. Reattach that file.");
    if (!old) changes.push({ path: assetPath(post.slug, image.path), mode: "100644", type: "blob", sha: image.sha });
    existingAssets.set(image.path, image.sha);
  }
  for (const relative of referencedAssets(post.body)) {
    if (!existingAssets.has(relative)) throw new BlogConflict("A referenced attachment is missing. Reattach it before saving.");
  }
  const content = serializePost(post);
  const blob = await githubApi<{ sha: string }>(session, `${state.base}/git/blobs`, {
    method: "POST", body: JSON.stringify({ content: Buffer.from(content).toString("base64"), encoding: "base64" }),
  });
  changes.push({ path: postPath(post.slug), mode: "100644", type: "blob", sha: blob.sha });
  if (oldSlug && oldSlug !== post.slug) changes.push({ path: postPath(oldSlug), mode: "100644", type: "blob", sha: null });
  const commit = await commitChanges(session, state, changes, `${oldSlug ? "Update" : "Add"} blog post: ${post.title}`);
  return { ...post, revision: blob.sha, commit };
}

export async function deleteEditorPost(session: BlogSession, slug: string, revision: string) {
  const state = await readHead(session);
  const files = validatePostTarget(state.tree.tree, slug, slug, revision);
  const changes: Change[] = [...files.keys()].filter(path => path.startsWith(postFolder(slug))).map(path => ({ path, mode: "100644", type: "blob", sha: null }));
  return commitChanges(session, state, changes, `Delete blog post: ${slug}`);
}
