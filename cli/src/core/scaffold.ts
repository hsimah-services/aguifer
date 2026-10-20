export type ScaffoldLanguage = "typescript" | "php";
export const scaffoldLanguages: readonly ScaffoldLanguage[] = ["typescript", "php"];

export const placeholderPrefix = "TODO";

export type ScaffoldOptions = {
  entryId: string;
  language: ScaffoldLanguage;
  portable: boolean;
};

export type ScaffoldFile = {
  /** Path relative to the entry folder. */
  relativePath: string;
  contents: string;
};

export function toPascalCase(kebabCase: string): string {
  return kebabCase
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
}

export function toCamelCase(kebabCase: string): string {
  const pascalCase = toPascalCase(kebabCase);
  return pascalCase.charAt(0).toLowerCase() + pascalCase.slice(1);
}

/**
 * Starter files for a new entry. Every discovery field starts with `TODO`, which `agua build` rejects,
 * so an unfinished scaffold cannot be merged by accident.
 */
export function scaffoldEntry({ entryId, language, portable }: ScaffoldOptions): ScaffoldFile[] {
  const [category = "", slug = ""] = entryId.split("/");
  const names = language === "typescript"
    ? { source: `${toCamelCase(slug)}.ts`, test: `${toCamelCase(slug)}.test.ts` }
    : { source: `${toPascalCase(slug)}.php`, test: `${toPascalCase(slug)}Test.php` };

  const files: ScaffoldFile[] = [
    { relativePath: "README.md", contents: renderReadme(entryId, language, names, portable) },
    {
      relativePath: `${language}/${names.source}`,
      contents: language === "typescript" ? renderTypescriptSource(entryId, slug) : renderPhpSource(entryId, category, slug),
    },
    {
      relativePath: `${language}/${names.test}`,
      contents: language === "typescript" ? renderTypescriptTest(slug) : renderPhpTest(category, slug),
    },
  ];
  if (portable) {
    files.push({ relativePath: "vectors.json", contents: renderVectors(entryId) });
  }
  return files;
}

function renderReadme(entryId: string, language: ScaffoldLanguage, names: { source: string; test: string }, portable: boolean): string {
  const portability = portable ? `portableTo: [${language}]` : "portable: false";
  return `---
id: ${entryId}
version: 1.0.0
summary: ${placeholderPrefix} one line describing what this does
useWhen:
  - ${placeholderPrefix} a situation in which an agent should reach for this
notFor: []
aliases: []
${portability}
implementations:
  ${language}:
    version: 1.0.0
    file: ${language}/${names.source}
    test: ${language}/${names.test}
    conformsTo: 1.0.0
changelog:
  1.0.0: Initial version.
---

# ${entryId.split("/")[1]}

${placeholderPrefix}: the gotchas this entry exists to get right, and why they matter.
`;
}

function renderVectors(entryId: string): string {
  return `${JSON.stringify(
    {
      schemaVersion: 1,
      entry: entryId,
      version: "1.0.0",
      cases: [{ name: `${placeholderPrefix} describe the case`, since: "1.0.0", tags: ["basic"], input: {}, expected: null }],
    },
    null,
    2,
  )}\n`;
}

function renderTypescriptSource(entryId: string, slug: string): string {
  return `/**
 * ${placeholderPrefix}: behaviour, parameters, return value and an example.
 *
 * @snippet ${entryId}@1.0.0
 */
export function ${toCamelCase(slug)}(): never {
  throw new Error("Not implemented");
}
`;
}

function renderTypescriptTest(slug: string): string {
  return `import { it } from "vitest";

it.todo("passes the shared vectors for ${slug}");
`;
}

function renderPhpSource(entryId: string, category: string, slug: string): string {
  return `<?php

declare(strict_types=1);

// Adjust the namespace to the target codebase when copying.
namespace Aguifer\\Snippets\\${toPascalCase(category)};

final class ${toPascalCase(slug)}
{
    /**
     * ${placeholderPrefix}: behaviour, parameters and return value.
     *
     * @snippet ${entryId}@1.0.0
     */
    public static function ${toCamelCase(slug)}(): never
    {
        throw new \\LogicException('Not implemented');
    }
}
`;
}

function renderPhpTest(category: string, slug: string): string {
  return `<?php

declare(strict_types=1);

namespace Aguifer\\Snippets\\${toPascalCase(category)};

use PHPUnit\\Framework\\TestCase;

require_once __DIR__ . '/${toPascalCase(slug)}.php';

final class ${toPascalCase(slug)}Test extends TestCase
{
    public function testPassesTheSharedVectors(): void
    {
        self::markTestIncomplete('Load ../vectors.json and assert every case.');
    }
}
`;
}
