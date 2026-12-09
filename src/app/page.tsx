import { Github, Linkedin, LockKeyhole } from "lucide-react";
import { getPosts } from "@/lib/blog";

export const dynamic = "force-dynamic";

export default async function Home() {
  const posts = await getPosts();
  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="site-name" href="/">Tarun Hariharan</a>
        <nav aria-label="Main navigation">
          <a href="https://github.com/24tarun" target="_blank" rel="noreferrer">GitHub</a>
          <a href="/resume.pdf" download="Tarun_Resume.pdf">Resume</a>
        </nav>
      </header>

      <article>
        <section className="section" aria-label="Projects">
          <ul className="project-list">
            {posts.map((post) => (
              <li key={post.slug}>
                <time dateTime={post.date}>{new Date(`${post.date}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</time>
                <a href={`/blog/${post.slug}`}>{post.title}</a>
              </li>
            ))}
          </ul>
        </section>
      </article>

      <footer>
        <div className="social-links" aria-label="Social links">
          <a href="https://github.com/24tarun" target="_blank" rel="noreferrer" aria-label="GitHub">
            <Github />
          </a>
          <a href="https://www.linkedin.com/in/tarun2k01/" target="_blank" rel="noreferrer" aria-label="LinkedIn">
            <Linkedin />
          </a>
          <a href="mailto:tarun2k01@gmail.com">Email</a>
          <a href="/admin" aria-label="Sign in" title="Sign in"><LockKeyhole /></a>
        </div>
      </footer>
    </main>
  );
}
