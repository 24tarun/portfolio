const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");

// Load the actual TypeScript modules without adding a test/build dependency.
function loader(overrides = {}) {
  const cache = new Map();
  function load(file) {
    const absolute = path.resolve(root, file);
    const relative = path.relative(root, absolute);
    if (Object.hasOwn(overrides, relative)) return overrides[relative];
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const mod = new Module(absolute, module);
    mod.filename = absolute;
    mod.paths = Module._nodeModulePaths(path.dirname(absolute));
    const nativeRequire = mod.require.bind(mod);
    mod.require = specifier => {
      if (specifier.startsWith(".") || specifier.startsWith("@/")) {
        const base = specifier.startsWith("@/") ? path.resolve(root, "src", specifier.slice(2)) : path.resolve(path.dirname(absolute), specifier);
        for (const candidate of [base, base + ".ts", base + ".tsx"]) {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return load(candidate);
        }
      }
      return nativeRequire(specifier);
    };
    cache.set(absolute, mod);
    const source = ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    mod._compile(source, absolute);
    return mod.exports;
  }
  return load;
}
const load = loader();
const { insertAt, imageMarkdown, referencedImages, validDate } = load("src/lib/blog-editor.ts");
const { serializePost, parsePost, slugify } = load("src/lib/blog.ts");
const imagePath = "./images/12345678-1234-1234-1234-123456789abc.webp";
const post = { title: "Winter hike", date: "2026-12-26", body: "Start\n\n" + imageMarkdown("photo.webp", imagePath) + "\n\nEnd", slug: "winter-hike", draft: false };

test("image insertion preserves text around a drop and returns the new cursor", () => {
  const inserted = insertAt("beforeafter", 6, 6, imageMarkdown("a[photo].jpg", imagePath), true);
  assert.equal(inserted.body, "before\n\n![a photo](" + imagePath + ")\n\nafter");
  assert.equal(inserted.body.slice(inserted.caret), "after");
  assert.deepEqual([...referencedImages(inserted.body)], [imagePath]);
});
test("image insertion replaces only the selected text and avoids redundant blank lines", () => {
  const inserted = insertAt("before\n\nreplace\n\nafter", 8, 15, "![Photo](" + imagePath + ")", true);
  assert.equal(inserted.body, "before\n\n![Photo](" + imagePath + ")\n\nafter");
});
test("only referenced attachment paths are collected, once each", () => {
  assert.deepEqual([...referencedImages(post.body + "\n![duplicate](" + imagePath + ")\n[link](/uploads/unrelated.webp)")], [imagePath]);
});
test("post metadata round-trips quotes, escaped text, draft status and date", () => {
  const sample = { ...post, title: 'The "Wank" \\ hike', draft: true };
  assert.deepEqual(parsePost(sample.slug, serializePost(sample)), sample);
  assert.equal(validDate("2026-02-29"), false);
  assert.equal(validDate("2028-02-29"), true);
  assert.match(slugify("a".repeat(79) + " b"), /^a+$/);
});

function fakeRepository(options = {}) {
  const calls = [];
  const existing = options.entries || [{ path: "content/blog/old/index.md", type: "blob", mode: "100644", sha: "original" }];
  const mock = {
    repoConfig: () => ({ owner: "owner", repo: "repo", branch: "main" }),
    githubApi: async (_, endpoint, init = {}) => {
      const method = init.method || "GET";
      const body = init.body ? JSON.parse(init.body) : undefined;
      calls.push({ endpoint, method, body });
      if (endpoint.endsWith("/git/ref/heads/main")) return { object: { sha: "head" } };
      if (endpoint.endsWith("/git/commits/head")) return { tree: { sha: "base-tree" } };
      if (endpoint.endsWith("/git/trees/base-tree?recursive=1")) return { sha: "base-tree", truncated: false, tree: existing };
      if (endpoint.endsWith("/git/blobs/original")) return { content: Buffer.from(serializePost({ ...post, slug: "old" })).toString("base64"), encoding: "base64" };
      if (endpoint.endsWith("/git/blobs") && method === "POST") return { sha: "post-blob" };
      if (endpoint.endsWith("/git/trees") && method === "POST") return { sha: "new-tree" };
      if (endpoint.endsWith("/git/commits") && method === "POST") return { sha: "new-commit" };
      if (endpoint.endsWith("/git/refs/heads/main") && method === "PATCH") return {};
      throw new Error("Unexpected request: " + endpoint);
    },
  };
  return { calls, ...loader({ "src/lib/github-cms.ts": mock })("src/lib/blog-repository.ts") };
}

test("saving a renamed post and its attachment atomically creates one non-forced commit", async () => {
  const repo = fakeRepository();
  const result = await repo.saveEditorPost({}, post, "old", "original", [{ path: imagePath, sha: "image-blob" }]);
  assert.equal(result.revision, "post-blob");
  assert.equal(result.commit, "new-commit");
  const tree = repo.calls.find(call => call.method === "POST" && call.endpoint.endsWith("/git/trees")).body;
  assert.equal(tree.base_tree, "base-tree");
  assert.deepEqual(tree.tree.map(entry => [entry.path, entry.sha]), [
    ["content/blog/winter-hike/" + imagePath.slice(2), "image-blob"], ["content/blog/winter-hike/index.md", "post-blob"], ["content/blog/old/index.md", null],
  ]);
  assert.equal(repo.calls.filter(call => call.method === "POST" && call.endpoint.endsWith("/git/commits")).length, 1);
  assert.deepEqual(repo.calls.at(-1).body, { sha: "new-commit", force: false });
});
test("stale edits and URL collisions stop before any remote write", async () => {
  const repo = fakeRepository();
  await assert.rejects(repo.saveEditorPost({}, post, "old", "stale", []), /changed on GitHub/);
  await assert.rejects(repo.saveEditorPost({}, { ...post, slug: "old" }, "", undefined, []), /already uses this URL/);
  assert.ok(repo.calls.every(call => call.method === "GET"));
});
test("a missing pending image is rejected before creating a commit", async () => {
  const repo = fakeRepository();
  await assert.rejects(repo.saveEditorPost({}, post, "", undefined, []), /referenced attachment is missing/);
  assert.ok(repo.calls.every(call => call.method === "GET"));
});
test("the editor reads current GitHub posts and their blob revisions", async () => {
  const repo = fakeRepository();
  const posts = await repo.listEditorPosts({});
  assert.equal(posts[0].slug, "old");
  assert.equal(posts[0].revision, "original");
});
test("Markdown preview renders the inline local image and formatting", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { Markdown } = load("src/components/markdown.tsx");
  const html = renderToStaticMarkup(React.createElement(Markdown, { source: "**bold** and *italic*\n\n" + imageMarkdown("photo.jpg", imagePath), resolveImage: () => "blob:local-preview" }));
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>italic<\/em>/);
  assert.match(html, /src="blob:local-preview"/);
});

test("upload stages image bytes without moving any branch", async () => {
  const calls = [];
  const mock = {
    getBlogSession: async () => ({}), repoConfig: () => ({ owner: "owner", repo: "repo" }),
    githubApi: async (_, endpoint, init) => { calls.push({ endpoint, init }); return { sha: "staged-blob" }; },
    blogError: () => ({ status: 502, error: "GitHub unavailable" }),
  };
  const upload = loader({ "src/lib/github-cms.ts": mock })("src/app/api/blog/upload/route.ts");
  const form = new FormData();
  form.set("path", imagePath);
  form.set("file", new Blob([Buffer.from("RIFF0000WEBP")], { type: "image/webp" }), "photo.webp");
  const response = await upload.POST(new Request("http://localhost/api/blog/upload", { method: "POST", body: form }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { path: imagePath, sha: "staged-blob" });
  assert.equal(calls.length, 1);
  assert.match(calls[0].endpoint, /\/git\/blobs$/);
  assert.equal(calls[0].init.method, "POST");
  const invalid = new FormData();
  invalid.set("path", imagePath);
  invalid.set("file", new Blob(["this is not an image"], { type: "image/webp" }), "fake.webp");
  const rejected = await upload.POST(new Request("http://localhost/api/blog/upload", { method: "POST", body: invalid }));
  assert.equal(rejected.status, 415);
  assert.equal(calls.length, 1);
});

test("Markdown preserves blank lines inside fenced code and renders adjacent headings and lists", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { Markdown } = load("src/components/markdown.tsx");
  const html = renderToStaticMarkup(React.createElement(Markdown, { source: "## Heading\nParagraph\n- first\n- second\n\n```js\na\n\nb\n```" }));
  assert.match(html, /<h2>Heading<\/h2><p>Paragraph<\/p><ul><li>first<\/li><li>second<\/li><\/ul>/);
  assert.match(html, /<pre><code>a\n\nb<\/code><\/pre>/);
});

test("renaming moves existing assets and deleting removes the complete post folder", async () => {
  const entries = [
    { path: "content/blog/old/index.md", type: "blob", mode: "100644", sha: "original" },
    { path: "content/blog/old/images/photo.webp", type: "blob", mode: "100644", sha: "photo" },
    { path: "content/blog/old/attachments/slides.pdf", type: "blob", mode: "100644", sha: "pdf" }
  ];
  const repo = fakeRepository({ entries });
  await repo.saveEditorPost({}, { ...post, body: "![Photo](./images/photo.webp)\n[[pdf:./attachments/slides.pdf]]" }, "old", "original", []);
  const changes = repo.calls.find(call => call.method === "POST" && call.endpoint.endsWith("/git/trees")).body.tree;
  assert.ok(changes.some(e => e.path === "content/blog/winter-hike/attachments/slides.pdf" && e.sha === "pdf"));
  assert.ok(changes.some(e => e.path === "content/blog/old/images/photo.webp" && e.sha === null));
  const deleting = fakeRepository({ entries });
  await deleting.deleteEditorPost({}, "old", "original");
  assert.deepEqual(deleting.calls.find(call => call.method === "POST" && call.endpoint.endsWith("/git/trees")).body.tree.map(e => [e.path, e.sha]), entries.map(e => [e.path, null]));
});
test("post-relative media URLs and PDF references resolve without allowing path traversal", () => {
  const { assetPath, assetUrl, referencedAssets } = load("src/lib/blog-assets.ts");
  assert.equal(assetUrl("winter-hike", "./images/photo.webp"), "/blog/winter-hike/media/images/photo.webp");
  assert.equal(assetUrl("winter-hike", "./attachments/slides.pdf"), "/blog/winter-hike/media/attachments/slides.pdf");
  assert.deepEqual([...referencedAssets("[[pdf:./attachments/slides.pdf]]")], ["./attachments/slides.pdf"]);
  assert.throws(() => assetPath("winter-hike", "./images/../../secret.pdf"));
});
