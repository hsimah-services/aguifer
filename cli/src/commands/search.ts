import { parseArgs } from "node:util";
import { loadEntries } from "../core/loader.ts";
import { formatProblem } from "../core/problem.ts";
import { resolveRepositoryRoot } from "../core/repository.ts";
import { searchEntries } from "../core/search.ts";

export const searchUsage = `agua search <query> [--json] [--limit <n>]

Find entries by summary, aliases and useWhen. Try two or three phrasings before concluding nothing exists.
--json prints an array of { id, version, summary, languages, score, matched }.`;

export function runSearch(argumentList: string[]): number {
  const { values, positionals } = parseArgs({
    args: argumentList,
    allowPositionals: true,
    options: {
      json: { type: "boolean", default: false },
      limit: { type: "string", default: "10" },
    },
  });

  const query = positionals.join(" ").trim();
  if (query === "") {
    console.error(searchUsage);
    return 1;
  }
  const limit = Number.parseInt(values.limit, 10);
  if (!Number.isInteger(limit) || limit < 1) {
    console.error("--limit must be a positive integer");
    return 1;
  }

  const { entries, problems } = loadEntries(resolveRepositoryRoot());
  for (const problem of problems) {
    console.error(formatProblem(problem));
  }

  const results = searchEntries(entries, query).slice(0, limit);

  if (values.json) {
    console.log(JSON.stringify(results, null, 2));
    return 0;
  }
  if (results.length === 0) {
    console.log(`No entries match "${query}". Try other phrasings, or read INDEX.md.`);
    return 0;
  }
  for (const result of results) {
    console.log(`${result.id}@${result.version}  [${result.languages.join(", ")}]`);
    console.log(`  ${result.summary}`);
    console.log(`  matched: ${result.matched.slice(0, 3).map((match) => `${match.field} "${match.text}"`).join("; ")}`);
  }
  return 0;
}
