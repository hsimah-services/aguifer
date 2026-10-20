import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { entriesDirectoryOf } from "./repository.ts";
import { splitFrontmatter } from "./frontmatter.ts";
import { errorAt, type Problem } from "./problem.ts";
import { entrySchema, type Entry } from "../schema/entry.ts";

export type LoadedEntry = {
  entry: Entry;
  /** Absolute path of the entry folder. */
  directory: string;
  /** Folder path relative to `entries/`, which must equal `entry.id`. */
  folderId: string;
  /** Markdown after the frontmatter. */
  readmeBody: string;
};

export type LoadResult = {
  entries: LoadedEntry[];
  problems: Problem[];
};

function listSubdirectories(directory: string): string[] {
  return readdirSync(directory)
    .filter((name) => !name.startsWith(".") && statSync(path.join(directory, name)).isDirectory())
    .sort();
}

/** Walks `entries/<category>/<slug>/README.md`, parsing and schema-validating each frontmatter block. */
export function loadEntries(repositoryRoot: string): LoadResult {
  const entriesDirectory = entriesDirectoryOf(repositoryRoot);
  const entries: LoadedEntry[] = [];
  const problems: Problem[] = [];

  for (const category of listSubdirectories(entriesDirectory)) {
    for (const slug of listSubdirectories(path.join(entriesDirectory, category))) {
      const folderId = `${category}/${slug}`;
      const directory = path.join(entriesDirectory, category, slug);
      const loaded = loadEntryFolder(directory, folderId, problems);
      if (loaded !== undefined) {
        entries.push(loaded);
      }
    }
  }

  return { entries, problems };
}

function loadEntryFolder(directory: string, folderId: string, problems: Problem[]): LoadedEntry | undefined {
  let markdown: string;
  try {
    markdown = readFileSync(path.join(directory, "README.md"), "utf8");
  } catch {
    problems.push(errorAt(folderId, "missing README.md"));
    return undefined;
  }

  const split = splitFrontmatter(markdown);
  if (split === undefined) {
    problems.push(errorAt(folderId, "README.md has no leading `---` frontmatter block"));
    return undefined;
  }

  let rawFrontmatter: unknown;
  try {
    rawFrontmatter = parseYaml(split.frontmatterYaml);
  } catch (error) {
    problems.push(errorAt(folderId, `frontmatter is not valid YAML: ${(error as Error).message}`));
    return undefined;
  }

  const parsed = entrySchema.safeParse(rawFrontmatter);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const issuePath = issue.path.length > 0 ? issue.path.join(".") : "(root)";
      problems.push(errorAt(folderId, `frontmatter ${issuePath}: ${issue.message}`));
    }
    return undefined;
  }

  return { entry: parsed.data, directory, folderId, readmeBody: split.body };
}
