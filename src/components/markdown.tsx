import type { ReactNode } from "react";

function inline(text: string): ReactNode[] {
  const pattern = /(!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/g;
  const result: ReactNode[] = [];
  let index = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > index) result.push(text.slice(index, match.index));
    if (match[1].startsWith("!")) result.push(<img key={match.index} src={match[3]} alt={match[2]} />);
    else if (match[4]) {
      const href = match[5];
      result.push(/^(https?:|mailto:|\/)/.test(href) ? <a key={match.index} href={href}>{match[4]}</a> : match[4]);
    } else if (match[6]) result.push(<strong key={match.index}>{match[6]}</strong>);
    else result.push(<code key={match.index}>{match[7]}</code>);
    index = pattern.lastIndex;
  }
  if (index < text.length) result.push(text.slice(index));
  return result;
}

function inlineWithBreaks(text: string): ReactNode[] {
  return text.split("\n").flatMap((line, index) => [
    ...(index ? [<br key={`break-${index}`} />] : []),
    ...inline(line),
  ]);
}

export function Markdown({ source }: { source: string }) {
  const blocks = source.trim().split(/\n\s*\n/);
  return <div className="markdown-body">{blocks.map((raw, i) => {
    const block = raw.trim();
    const pdf = block.match(/^\[\[pdf:(\/[a-z0-9._/-]+\.pdf)\]\]$/i);
    if (pdf) return <iframe key={i} className="presentation-embed" src={pdf[1]} title="Presentation slides" />;
    if (/^```/.test(block)) return <pre key={i}><code>{block.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "")}</code></pre>;
    const heading = block.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      const text = inline(heading[2]);
      if (heading[1].length === 1) return <h1 key={i}>{text}</h1>;
      if (heading[1].length === 2) return <h2 key={i}>{text}</h2>;
      if (heading[1].length === 3) return <h3 key={i}>{text}</h3>;
      return <h4 key={i}>{text}</h4>;
    }
    if (/^>\s?/.test(block)) return <blockquote key={i}>{inline(block.replace(/^>\s?/gm, ""))}</blockquote>;
    if (/^[-*+]\s/m.test(block)) return <ul key={i}>{block.split("\n").map((line, j) => <li key={j}>{inline(line.replace(/^[-*+]\s+/, ""))}</li>)}</ul>;
    if (/^\d+\.\s/m.test(block)) return <ol key={i}>{block.split("\n").map((line, j) => <li key={j}>{inline(line.replace(/^\d+\.\s+/, ""))}</li>)}</ol>;
    if (/^!\[[^\]]*\]\([^)]+\)$/.test(block)) return <p className="image-block" key={i}>{inline(block)}</p>;
    return <p key={i}>{inlineWithBreaks(block)}</p>;
  })}</div>;
}
