import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

// Only the languages aguifer entries use. Importing `shiki/langs` wholesale would emit a chunk per bundled language.
const highlighterPromise = createHighlighterCore({
  themes: [import("shiki/themes/github-light.mjs"), import("shiki/themes/github-dark.mjs")],
  langs: [
    import("shiki/langs/typescript.mjs"),
    import("shiki/langs/tsx.mjs"),
    import("shiki/langs/php.mjs"),
    import("shiki/langs/hack.mjs"),
    import("shiki/langs/csharp.mjs"),
    import("shiki/langs/json.mjs"),
  ],
  engine: createJavaScriptRegexEngine(),
});

const knownLanguages = new Set(["typescript", "tsx", "php", "hack", "csharp", "json"]);

/** Highlighted HTML with both themes as CSS variables, switched by `prefers-color-scheme` in styles.css. */
export async function highlightToHtml(code: string, language: string): Promise<string> {
  const highlighter = await highlighterPromise;
  return highlighter.codeToHtml(code, {
    lang: knownLanguages.has(language) ? language : "typescript",
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
  });
}
