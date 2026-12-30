import { Fragment, type ReactNode } from "react";

type ImageResolver = (url: string) => string;
const identityImage: ImageResolver = url => url;

function inline(text: string, resolveImage: ImageResolver): ReactNode[] {
  const pattern = /(!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*)/g;
  const result: ReactNode[] = [];
  let index = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > index) result.push(text.slice(index, match.index));
    if (match[1].startsWith("!")) result.push(<img key={match.index} src={resolveImage(match[3])} alt={match[2]} />);
    else if (match[4]) {
      const href = resolveImage(match[5]);
      result.push(/^(https?:|mailto:|\/)/.test(href) ? <a key={match.index} href={href}>{match[4]}</a> : match[4]);
    } else if (match[6]) result.push(<strong key={match.index}>{match[6]}</strong>);
    else if (match[7]) result.push(<code key={match.index}>{match[7]}</code>);
    else result.push(<em key={match.index}>{match[8]}</em>);
    index = pattern.lastIndex;
  }
  if (index < text.length) result.push(text.slice(index));
  return result;
}

function inlineWithBreaks(text: string, resolveImage: ImageResolver): ReactNode[] {
  return text.split("\n").map((line, index) => <Fragment key={index}>{index > 0 && <br />}{inline(line, resolveImage)}</Fragment>);
}

export function Markdown({ source, resolveImage = identityImage }: { source: string; resolveImage?: ImageResolver }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  const heading = /^(#{1,4})\s+(.+)$/;
  const unordered = /^[-*+]\s+/;
  const ordered = /^\d+\.\s+/;
  const quote = /^>\s?/;
  const pdf = /^\[\[pdf:((?:\.\/|\/)[a-z0-9._/-]+\.pdf)\]\]$/i;
  const picture = /^!\[[^\]]*\]\([^)]+\)$/;
  const divider = /^(-{3,}|_{3,}|\*{3,})$/;
  const isBoundary = (text: string) => !text.trim() || [heading, unordered, ordered, quote, pdf, picture, divider, /^```/].some(pattern => pattern.test(text.trim()));
  for (let index = 0; index < lines.length;) {
    const key = index;
    const line = lines[index].trim();
    if (!line) { index++; continue; }
    if (line.startsWith("```")) {
      const code: string[] = [];
      index++;
      while (index < lines.length && !lines[index].trim().startsWith("```")) code.push(lines[index++]);
      if (index < lines.length) index++;
      blocks.push(<pre key={key}><code>{code.join("\n")}</code></pre>);
      continue;
    }
    const match = line.match(heading);
    if (match) {
      const text = inline(match[2], resolveImage);
      const Tag = (["h1", "h2", "h3", "h4"] as const)[match[1].length - 1];
      blocks.push(<Tag key={key}>{text}</Tag>); index++; continue;
    }
    const embedded = line.match(pdf);
    if (embedded) { blocks.push(<iframe key={key} className="presentation-embed" src={resolveImage(embedded[1])} title="Presentation slides" />); index++; continue; }
    if (divider.test(line)) { blocks.push(<hr key={key} />); index++; continue; }
    if (picture.test(line)) { blocks.push(<p className="image-block" key={key}>{inline(line, resolveImage)}</p>); index++; continue; }
    if (quote.test(line)) {
      const items: string[] = [];
      while (index < lines.length && quote.test(lines[index].trim())) items.push(lines[index++].trim().replace(quote, ""));
      blocks.push(<blockquote key={key}>{inlineWithBreaks(items.join("\n"), resolveImage)}</blockquote>); continue;
    }
    const list = unordered.test(line) ? unordered : ordered.test(line) ? ordered : null;
    if (list) {
      const items: ReactNode[] = [];
      while (index < lines.length && list.test(lines[index].trim())) {
        const item = index++;
        items.push(<li key={item}>{inline(lines[item].trim().replace(list, ""), resolveImage)}</li>);
      }
      const Tag = list === unordered ? "ul" : "ol";
      blocks.push(<Tag key={key}>{items}</Tag>); continue;
    }
    const paragraph = [lines[index++]];
    while (index < lines.length && !isBoundary(lines[index])) paragraph.push(lines[index++]);
    blocks.push(<p key={key}>{inlineWithBreaks(paragraph.join("\n").trim(), resolveImage)}</p>);
  }
  return <div className="markdown-body">{blocks}</div>;
}
