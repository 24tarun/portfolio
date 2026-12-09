import { NextRequest, NextResponse } from "next/server";
import { sealSession, sessionCookie } from "@/lib/github-cms";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (!code || !state || state !== request.cookies.get("blog_oauth_state")?.value) {
    return NextResponse.redirect(new URL("/admin?error=oauth-state", process.env.BLOG_BASE_URL || request.url));
  }
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) return NextResponse.redirect(new URL("/admin?error=oauth-not-configured", process.env.BLOG_BASE_URL || request.url));

  const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code }),
    cache: "no-store",
  });
  const tokenData = await tokenResponse.json() as { access_token?: string; error?: string };
  if (!tokenData.access_token) return NextResponse.redirect(new URL("/admin?error=oauth-token", process.env.BLOG_BASE_URL || request.url));

  const userResponse = await fetch("https://api.github.com/user", { headers: { Authorization: `Bearer ${tokenData.access_token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }, cache: "no-store" });
  if (!userResponse.ok) return NextResponse.redirect(new URL("/admin?error=oauth-user", process.env.BLOG_BASE_URL || request.url));
  const user = await userResponse.json() as { login: string; name?: string | null };
  const allowed = (process.env.BLOG_ADMIN_GITHUB_USER || "").toLowerCase();
  if (!allowed || user.login.toLowerCase() !== allowed) return NextResponse.redirect(new URL("/admin?error=not-authorized", process.env.BLOG_BASE_URL || request.url));

  const response = NextResponse.redirect(new URL("/admin", process.env.BLOG_BASE_URL || request.url));
  response.cookies.set(sessionCookie(sealSession({ token: tokenData.access_token, login: user.login, name: user.name || user.login })));
  response.cookies.delete("blog_oauth_state");
  return response;
}
