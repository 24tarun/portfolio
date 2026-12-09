import { getBlogSession } from "@/lib/github-cms";
import { AdminEditor } from "@/components/admin-editor";
import { Github } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getBlogSession();
  const { error } = await searchParams;
  return <main className="admin-shell">
    {!session ? <section className="login-panel">
      <a className="github-icon-login" href="/api/auth/github" aria-label="Sign in with GitHub"><Github aria-hidden="true" /></a>
      {error && <span className="login-error" role="status">Sign-in failed. Check the GitHub and Vercel settings.</span>}
    </section> : <AdminEditor login={session.login} name={session.name} />}
  </main>;
}
