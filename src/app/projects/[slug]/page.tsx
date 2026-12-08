import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Project = {
  title: string;
  date: string;
  displayDate: string;
  url: string;
  linkLabel: string;
  paragraphs: string[];
};

const projects: Record<string, Project> = {
  tas: {
    title: "TAS",
    date: "2026-11-25",
    displayDate: "25 Nov, 2026",
    url: "https://tas.tarunh.com/",
    linkLabel: "Open TAS",
    paragraphs: [
      "TAS is a social to-do list with real stakes. You set a deadline, decide what is at stake, and ask someone to vouch for the work when it is done.",
      "Tasks can be verified by a friend using photo or video proof, or reviewed by an AI voucher when nobody is available. It also includes timed Pomodoro sessions and a ledger that keeps track of missed tasks and their agreed costs.",
    ],
  },
  "beer-review": {
    title: "Tarun’s Beer Review",
    date: "2026-04-17",
    displayDate: "17 Apr, 2026",
    url: "https://tarunsbeerreview.tarunh.com/",
    linkLabel: "Open Tarun’s Beer Review",
    paragraphs: [
      "I wanted a simple place to remember the beers I try—not just their names, but where I had them and what they actually tasted like to me.",
      "The result is a personal beer diary with photos, dates, ratings, notes, search, and sorting. The reviews are deliberately informal: part tasting note, part memory from the day.",
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(projects).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = projects[slug];

  return {
    title: project ? `${project.title} — Tarun Hariharan` : "Project not found",
    description: project?.paragraphs[0],
  };
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = projects[slug];

  if (!project) notFound();

  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="site-name" href="/">Tarun Hariharan</a>
        <nav aria-label="Main navigation">
          <a href="/">Home</a>
          <a href="https://github.com/24tarun" target="_blank" rel="noreferrer">GitHub</a>
          <a href="/resume.pdf" download="Tarun_Resume.pdf">Resume</a>
        </nav>
      </header>

      <article className="project-post">
        <h1>{project.title}</h1>
        <time dateTime={project.date}>{project.displayDate}</time>

        {project.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}

        <p>
          <a href={project.url} target="_blank" rel="noreferrer">
            {project.linkLabel} <span aria-hidden="true">↗</span>
          </a>
        </p>
      </article>
    </main>
  );
}
