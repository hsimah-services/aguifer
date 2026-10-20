import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export type SnippetTag = {
  /** Path relative to the scanned directory. */
  file: string;
  line: number;
  entryId: string;
  version: string;
};

const snippetTagPattern = /@snippet\s+([a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*)@(\d+\.\d+\.\d+)/g;
const maximumFileBytes = 1_000_000;
const ignoredDirectoryNames = new Set([".git", "node_modules", "vendor", "dist", "build", "coverage", ".next"]);

/** Finds every `@snippet <id>@<version>` provenance tag in the text files under `directory`. */
export function scanForSnippetTags(directory: string): SnippetTag[] {
  const tags: SnippetTag[] = [];
  for (const relativeFile of listCandidateFiles(directory)) {
    const contents = readTextFile(path.join(directory, relativeFile));
    if (contents === undefined) {
      continue;
    }
    contents.split("\n").forEach((lineText, lineIndex) => {
      for (const match of lineText.matchAll(snippetTagPattern)) {
        tags.push({ file: relativeFile, line: lineIndex + 1, entryId: match[1] as string, version: match[2] as string });
      }
    });
  }
  return tags;
}

/** Prefers `git ls-files` so ignored files are skipped; falls back to a directory walk outside a repository. */
function listCandidateFiles(directory: string): string[] {
  try {
    const output = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
      cwd: directory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });
    return output.split("\0").filter((file) => file !== "");
  } catch {
    return walkDirectory(directory, "");
  }
}

function walkDirectory(root: string, relativeDirectory: string): string[] {
  const files: string[] = [];
  for (const dirent of readdirSync(path.join(root, relativeDirectory), { withFileTypes: true })) {
    const relativePath = path.join(relativeDirectory, dirent.name);
    if (dirent.isDirectory()) {
      if (!ignoredDirectoryNames.has(dirent.name)) {
        files.push(...walkDirectory(root, relativePath));
      }
    } else if (dirent.isFile()) {
      files.push(relativePath);
    }
  }
  return files;
}

function readTextFile(absolutePath: string): string | undefined {
  try {
    if (statSync(absolutePath).size > maximumFileBytes) {
      return undefined;
    }
    const contents = readFileSync(absolutePath);
    return contents.includes(0) ? undefined : contents.toString("utf8");
  } catch {
    return undefined;
  }
}
