import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  if (!clientId) return NextResponse.redirect(new URL("/admin?error=oauth-not-configured", request.url));
  const state = randomBytes(24).toString("base64url");
  const callback = new URL("/api/auth/github/callback", process.env.BLOG_BASE_URL || request.url).toString();
  const target = new URL("https://github.com/login/oauth/authorize");
  target.searchParams.set("client_id", clientId);
  target.searchParams.set("redirect_uri", callback);
  target.searchParams.set("scope", "public_repo");
  target.searchParams.set("state", state);
  const response = NextResponse.redirect(target);
  response.cookies.set("blog_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return response;
}
