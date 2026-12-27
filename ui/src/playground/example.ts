import type { UiEntry } from "../../../cli/src/core/ui-data.ts";
import type { VectorCase } from "../../../cli/src/schema/vectors.ts";
import { findTypescriptImplementation } from "../implementation.ts";

export type PlaygroundSnippet = {
  entrypoint: string;
  /** Path shown to people, relative to the entry folder. */
  file: string;
  /** What the example imports, e.g. `./removeByKey.ts`. */
  moduleSpecifier: string;
  source: string;
  exampleCode: string;
};

/**
 * False for values that need a test adapter (the `$` tags in docs/CONVENTIONS.md), and for a `__proto__` key, which
 * means something else in an object literal than in JSON.
 */
function isPlainJson(value: unknown): boolean {
  if (typeof value !== "object" || value === null) {
    return value !== undefined;
  }
  return Object.entries(value).every(([key, child]) => !key.startsWith("$") && key !== "__proto__" && isPlainJson(child));
}

function isUsableInExample(vectorCase: VectorCase, parameters: readonly string[]): boolean {
  const isSkipped = vectorCase.skip.some((skip) => skip.language === "typescript");
  return !isSkipped && parameters.every((parameter) => isPlainJson(vectorCase.input[parameter]));
}

function renderExample(entrypoint: string, moduleSpecifier: string, parameters: readonly string[], vectorCase: VectorCase | undefined): string {
  const importLine = `import { ${entrypoint} } from ${JSON.stringify(moduleSpecifier)};\n\n`;
  if (vectorCase === undefined) {
    return `${importLine}console.log(${entrypoint});\n`;
  }
  const argumentLines = parameters.map((parameter) => `  ${JSON.stringify(vectorCase.input[parameter])},\n`).join("");
  const expectation = vectorCase.expectedError === undefined ? `Expected: ${JSON.stringify(vectorCase.expected)}` : `Expected to throw: ${vectorCase.expectedError}`;
  return `${importLine}// Shared vector: ${vectorCase.name}\nconst result = ${entrypoint}(\n${argumentLines});\n\nconsole.log(result);\n// ${expectation}\n`;
}

/** What the playground needs, or undefined for entries without both a TypeScript implementation and shared vectors. */
export function findPlaygroundSnippet({ entry, sources, vectors }: UiEntry): PlaygroundSnippet | undefined {
  const implementation = findTypescriptImplementation(entry);
  const source = sources.typescript?.source;
  const { parameters } = entry;
  if (implementation === undefined || source === undefined || vectors === undefined || parameters === undefined) {
    return undefined;
  }
  const { entrypoint, file } = implementation;
  const moduleSpecifier = `./${file.split("/").at(-1)}`;
  const vectorCase = vectors.cases.find((candidate) => isUsableInExample(candidate, parameters));
  return { entrypoint, file, moduleSpecifier, source, exampleCode: renderExample(entrypoint, moduleSpecifier, parameters, vectorCase) };
}
