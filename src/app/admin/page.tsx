import { getBlogSession } from "@/lib/github-cms";
import { AdminEditor } from "@/components/admin-editor";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getBlogSession();
  const { error } = await searchParams;
  const messages: Record<string, string> = {
    "oauth-not-configured": "GitHub sign-in is not configured yet. Add the OAuth settings to the deployment environment.",
    "oauth-state": "Sign-in expired or could not be verified. Please try again.",
    "oauth-token": "GitHub did not return an access token.",
    "oauth-user": "Could not verify your GitHub account.",
    "not-authorized": "This GitHub account is not allowed to edit the blog.",
  };
  return <main className="admin-shell">
    <header className="admin-topbar"><a className="admin-brand" href="/">TH<span>.</span></a><span>THE WRITING ROOM</span><a href="/blog">View blog ↗</a></header>
    {!session ? <section className="login-panel"><div className="login-mark">✳</div><span className="eyebrow">PRIVATE WORKSPACE</span><h1>Your ideas,<br />in progress.</h1><p>Sign in with the GitHub account authorized to edit this site. Posts are saved directly to the repository.</p>{error && <div className="error-note">{messages[error] || "Sign-in failed. Please try again."}</div>}<a className="button button-primary github-login" href="/api/auth/github"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.54v-2.1c-3.1.68-3.76-1.31-3.76-1.31-.5-1.29-1.24-1.63-1.24-1.63-1.02-.7.08-.69.08-.69 1.12.08 1.71 1.15 1.71 1.15 1 .71 2.64.5 3.28.38.1-.73.39-1.23.7-1.52-2.48-.28-5.09-1.24-5.09-5.5 0-1.22.44-2.21 1.15-2.99-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.11-1.44 3.05-1.14 3.05-1.14.61 1.54.23 2.68.11 2.96.72.78 1.15 1.77 1.15 2.99 0 4.27-2.61 5.21-5.1 5.49.4.35.75 1.02.75 2.06v3.06c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z"/></svg>Continue with GitHub <span>↗</span></a><small>Access is limited to the configured GitHub username.</small></section> : <AdminEditor login={session.login} name={session.name} />}
  </main>;
}
