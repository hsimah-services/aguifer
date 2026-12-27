import { transform } from "sucrase";
import type { PlaygroundSnippet } from "./example.ts";
import workerRuntimeSource from "./workerRuntime.js?raw";

/** Strips types and turns imports into `require` calls. Types are not checked. */
function compileModule(typescriptSource: string): string {
  return transform(typescriptSource, { transforms: ["typescript", "imports"], production: true }).code;
}

/**
 * Builds the whole Worker script. Each module becomes the body of a function, which needs no `eval`, so it runs under
 * Artechive's Content Security Policy. Throws if either source has a syntax error.
 */
export function buildWorkerSource(snippet: Pick<PlaygroundSnippet, "moduleSpecifier" | "source">, exampleCode: string): string {
  return `${workerRuntimeSource}
startPlayground(
  { ${JSON.stringify(snippet.moduleSpecifier)}: function (exports, require) {
${compileModule(snippet.source)}
  } },
  async function (exports, require) {
${compileModule(exampleCode)}
  },
);
`;
}
