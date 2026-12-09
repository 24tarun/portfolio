# Tarun's portfolio and writing site

This is a Next.js portfolio with a GitHub-backed writing editor. Blog posts are Markdown files under `content/blog/`; uploaded images are committed under `public/uploads/`. The editor writes directly to the configured GitHub branch, so the hosting provider can build and publish those content commits without a database.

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

The editor can create and edit posts, save drafts using the `draft` tag, publish posts, delete posts, preview Markdown, and upload JPEG, PNG, WebP, GIF, or AVIF images up to 25 MiB. A save creates a commit; the public site shows the changed content after the hosting provider finishes its deployment.

## Local development

Run `npm install`, configure the local environment values above, then run `npm run dev`. The site is available at `http://localhost:9002`.
