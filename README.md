# Tarun's portfolio and writing site

This is a Next.js portfolio with a GitHub-backed writing editor. Each blog post is a self-contained folder under `content/blog/<slug>/`, with `index.md`, `images/` and `attachments/` as needed. Markdown uses relative links such as `./images/photo.webp` and `[[pdf:./attachments/slides.pdf]]`. The editor writes directly to the configured GitHub branch, so the hosting provider can build and publish those content commits without a database.

## GitHub editor setup

1. Create a GitHub OAuth App under **Settings → Developer settings → OAuth Apps**. Set its callback URL to `https://YOUR_SITE_HOST/api/auth/github/callback` (use `http://localhost:9002/api/auth/github/callback` for local development).
2. Set these server-side environment variables in the hosting dashboard and local `.env.local`:

   - `GITHUB_OAUTH_CLIENT_ID`: OAuth app client ID.
   - `GITHUB_OAUTH_CLIENT_SECRET`: OAuth app client secret. Keep this server-side; never expose it with a `NEXT_PUBLIC_` prefix.
   - `BLOG_SESSION_SECRET`: random secret of at least 32 characters. Generate one with `openssl rand -hex 32`.
   - `BLOG_ADMIN_GITHUB_USER`: the single GitHub login allowed to use the editor.
   - `GITHUB_REPOSITORY`: `owner/repository` (defaults to `24tarun/portfolio`).
   - `GITHUB_BRANCH`: target branch (defaults to `main`).
   - `BLOG_BASE_URL`: canonical site origin, such as `https://your-site.example` (use `http://localhost:9002` locally). This keeps OAuth redirects on the expected host.

3. Ensure the hosting provider deploys when commits land on that branch. For a public repository, the editor asks for GitHub's `public_repo` permission so it can commit Markdown and images. A private repo requires changing the requested scope to `repo` and authorizing the OAuth app for that repository.
4. Visit `/admin`, choose **Continue with GitHub**, and sign in with the configured allowed account.

## Writing and publishing

Visit `/admin` after signing in. The post list reads the current GitHub branch directly, so saved drafts and recently published posts are immediately available in the editor even while the public deployment is building.

- Create a post, choose a publication date, and optionally customize its URL. Existing URLs remain stable when their titles change unless you explicitly edit the URL field.
- Write Markdown using the toolbar, keyboard shortcuts, or plain text. Switch between Write, Split, and Preview; the preview uses the same renderer as the public blog.
- Drag one or more images into the Markdown field at the desired insertion point, paste an image from the clipboard, or use the Image button. The editor inserts Markdown automatically and shows a local preview. It accepts JPEG, PNG, WebP, GIF and AVIF; large photos are optimized locally, and images must be at most 3 MiB after optimization.
- Save draft or Publish. The editor first stages referenced images as Git blobs without updating the branch, then commits the Markdown and attachments together. Use the PDF button to attach a PDF (up to 4 MiB). Renaming a post moves its folder and deleting it removes its folder, including its media. A failed save keeps the editor contents and can be retried. A stale revision or URL collision is rejected rather than overwriting another post.
- Unsaved changes and attached image bytes are stored in IndexedDB for recovery in the same browser. Switching posts prompts before discarding unsaved changes. Cmd/Ctrl+S saves according to the current post's draft status.
- The public site updates after the hosting provider deploys the commit. Drafts are excluded from the public site, but remain visible in repository history if the repository is public.

Run the editor tests with `node --test tests/blog-editor.test.cjs`. They cover image insertion, Markdown preview, metadata, atomic commits, and conflict handling.

## Local development

Run `npm install`, configure the local environment values above, then run `npm run dev`. The site is available at `http://localhost:9002`.
