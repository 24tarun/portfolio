import { cookies } from "next/headers";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const cookieName = "blog_session";
const key = () => {
  const secret = process.env.BLOG_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("BLOG_SESSION_SECRET must be at least 32 characters.");
  return Buffer.from(secret.slice(0, 32));
};

export type BlogSession = { token: string; login: string; name: string };

export function sealSession(session: BlogSession) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(session)), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}

export function openSession(value: string): BlogSession | null {
  try {
    const [iv, tag, body] = value.split(".").map((part) => Buffer.from(part, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    const session = JSON.parse(Buffer.concat([decipher.update(body), decipher.final()]).toString()) as BlogSession;
    if (!session.token || !session.login) return null;
    return session;
  } catch { return null; }
}

export async function getBlogSession() {
  const jar = await cookies();
  const value = jar.get(cookieName)?.value;
  return value ? openSession(value) : null;
}

export function sessionCookie(value: string) {
  return { name: cookieName, value, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 7 };
}

export function repoConfig() {
  const repo = process.env.GITHUB_REPOSITORY || "24tarun/portfolio";
  const [owner, name] = repo.split("/");
  if (!owner || !name || repo.split("/").length !== 2) throw new Error("GITHUB_REPOSITORY must be owner/repository.");
  return { owner, repo: name, branch: process.env.GITHUB_BRANCH || "main" };
}

export async function githubApi<T>(session: BlogSession, endpoint: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`https://api.github.com${endpoint}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${session.token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new GitHubError(response.status, `GitHub API ${response.status}: ${detail.slice(0, 400)}`);
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export class GitHubError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function blogError(error: unknown) {
  if (error instanceof GitHubError) {
    if (error.status === 401) return { status: 401, error: "GitHub sign-in expired. Sign in again, then retry." };
    if (error.status === 403) return { status: 403, error: "GitHub denied access. Check repository permissions." };
    if ([409, 422].includes(error.status)) return { status: 409, error: "GitHub changed while you were saving. Your work is still in the editor. Retry or reload the post." };
  }
  return { status: 502, error: "Could not reach GitHub. Your work is still in the editor. Try again." };
}
