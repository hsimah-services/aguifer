import type { LoadedEntry } from "./loader.ts";
import { implementedLanguages, type SupportedLanguage } from "../schema/entry.ts";

const stopWords = new Set(["a", "an", "the", "of", "from", "to", "in", "by", "with", "for", "and", "or", "is", "it"]);
const strippableSuffixes = ["ing", "ed", "es", "s", "e"];

const aliasWeight = 5;
const useWhenWeight = 4;
const idWeight = 3;
const summaryWeight = 2;
const wholePhraseBonus = 6;

export type SearchMatchField = "alias" | "useWhen" | "id" | "summary";

export type SearchMatch = {
  field: SearchMatchField;
  text: string;
};

export type SearchResult = {
  id: string;
  version: string;
  summary: string;
  languages: SupportedLanguage[];
  score: number;
  matched: SearchMatch[];
};

/** Crude suffix stripping so "removing", "removes" and "remove" meet at one stem. */
export function stemToken(token: string): string {
  for (const suffix of strippableSuffixes) {
    if (token.length > suffix.length + 2 && token.endsWith(suffix)) {
      return token.slice(0, -suffix.length);
    }
  }
  return token;
}

/** Separates the words of identifiers, so `removeByKey` and `parseJSONText` match entries written as phrases. */
function splitCamelCase(text: string): string {
  return text.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");
}

export function tokenizeToStems(text: string): string[] {
  return splitCamelCase(text)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token !== "" && !stopWords.has(token))
    .map(stemToken);
}

type SearchableField = { field: SearchMatchField; text: string; weight: number; stems: Set<string> };

function searchableFieldsOf({ entry }: LoadedEntry): SearchableField[] {
  const fields: [SearchMatchField, string, number][] = [
    ...entry.aliases.map((text): [SearchMatchField, string, number] => ["alias", text, aliasWeight]),
    ...entry.useWhen.map((text): [SearchMatchField, string, number] => ["useWhen", text, useWhenWeight]),
    ["id", entry.id, idWeight],
    ["summary", entry.summary, summaryWeight],
  ];
  return fields.map(([field, text, weight]) => ({ field, text, weight, stems: new Set(tokenizeToStems(text)) }));
}

/**
 * Ranks entries against a free-text query. Alias and `useWhen` hits outrank id hits, which outrank summary hits;
 * a query that appears whole inside one phrase earns a bonus. Entries scoring zero are dropped.
 */
export function searchEntries(loadedEntries: readonly LoadedEntry[], query: string): SearchResult[] {
  const queryStems = [...new Set(tokenizeToStems(query))];
  if (queryStems.length === 0) {
    return [];
  }
  const normalizedQuery = queryStems.join(" ");

  const results: SearchResult[] = [];
  for (const loaded of loadedEntries) {
    const matched = new Map<string, SearchMatch>();
    let score = 0;

    const fields = searchableFieldsOf(loaded);
    for (const queryStem of queryStems) {
      let bestWeight = 0;
      for (const field of fields) {
        if (field.stems.has(queryStem)) {
          bestWeight = Math.max(bestWeight, field.weight);
          matched.set(`${field.field}:${field.text}`, { field: field.field, text: field.text });
        }
      }
      score += bestWeight;
    }

    for (const field of fields) {
      if (field.field !== "summary" && [...field.stems].join(" ").includes(normalizedQuery) && queryStems.length > 1) {
        score += wholePhraseBonus;
      }
    }

    if (score > 0) {
      results.push({
        id: loaded.entry.id,
        version: loaded.entry.version,
        summary: loaded.entry.summary,
        languages: implementedLanguages(loaded.entry),
        score,
        matched: [...matched.values()],
      });
    }
  }

  return results.sort((left, right) => right.score - left.score || left.id.localeCompare(right.id));
}
