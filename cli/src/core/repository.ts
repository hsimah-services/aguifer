import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Absolute path of the aguifer repository this CLI lives in.
 * Resolved from this file's location (never the working directory) so agents do not build repo paths by hand.
 * `AGUA_REPOSITORY` overrides it for tests.
 */
export function resolveRepositoryRoot(): string {
  const override = process.env["AGUA_REPOSITORY"];
  if (override !== undefined && override !== "") {
    return path.resolve(override);
  }
  const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(currentDirectory, "../../..");
}

export function entriesDirectoryOf(repositoryRoot: string): string {
  return path.join(repositoryRoot, "entries");
}
