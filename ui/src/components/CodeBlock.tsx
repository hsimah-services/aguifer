import { useEffect, useState } from "react";
import { highlightToHtml } from "../highlight.ts";
import { CopyButton } from "./CopyButton.tsx";

type CodeBlockProps = { code: string; language: string; caption?: string };

export function CodeBlock({ code, language, caption }: CodeBlockProps) {
  const [html, setHtml] = useState<string | undefined>();

  useEffect(() => {
    let isCurrent = true;
    setHtml(undefined);
    highlightToHtml(code, language)
      .then((highlighted) => isCurrent && setHtml(highlighted))
      .catch(() => undefined); // falls back to plain text below
    return () => {
      isCurrent = false;
    };
  }, [code, language]);

  return (
    <figure className="code-block">
      <figcaption className="code-caption">
        <span>{caption ?? language}</span>
        <CopyButton text={code} />
      </figcaption>
      {html === undefined ? (
        <pre className="code-plain" tabIndex={0}><code>{code}</code></pre>
      ) : (
        <div className="code-highlighted" tabIndex={0} dangerouslySetInnerHTML={{ __html: html }} />
      )}
    </figure>
  );
}
