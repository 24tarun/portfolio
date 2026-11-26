import { FaGithub, FaLinkedin } from "react-icons/fa";

const projects = [
  {
    name: "Tarun’s Beer Review",
    url: "https://tarunsbeerreview.tarunh.com/",
  },
  {
    name: "TAS",
    url: "https://tas.tarunh.com/",
  },
];

export default function Home() {
  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="site-name" href="/">Tarun Hariharan</a>
        <nav aria-label="Main navigation">
          <a href="#projects">Projects</a>
          <a href="https://github.com/24tarun" target="_blank" rel="noreferrer">GitHub</a>
          <a href="/resume.pdf" download="Tarun_Resume.pdf">Resume</a>
        </nav>
      </header>

      <article>
        <h1>Hello, I’m Tarun.</h1>
        <p className="intro" id="about">
          I’m a master’s student at Saarland University. This is my corner of
          the internet for a few projects and things I’m working on.
        </p>

        <section className="section" id="projects">
          <h2>Projects</h2>
          <ul className="project-list">
            {projects.map((project) => (
              <li key={project.name}>
                <span className="project-kind">PROJECT</span>
                <a href={project.url} target="_blank" rel="noreferrer">
                  {project.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </article>

      <footer>
        <span>Thanks for stopping by.</span>
        <div className="social-links" aria-label="Social links">
          <a href="https://github.com/24tarun" target="_blank" rel="noreferrer" aria-label="GitHub">
            <FaGithub />
          </a>
          <a href="https://www.linkedin.com/in/tarun2k01/" target="_blank" rel="noreferrer" aria-label="LinkedIn">
            <FaLinkedin />
          </a>
          <a href="mailto:tarun2k01@gmail.com">Email</a>
        </div>
      </footer>
    </main>
  );
}
