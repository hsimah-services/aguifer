// Every page on Artechive shares one origin, so keys carry the extension's name.
const storageKeyOf = (entryId: string): string => `aguifer:playground:${entryId}`;

export function readSavedCode(entryId: string): string | undefined {
  try {
    return window.localStorage.getItem(storageKeyOf(entryId)) ?? undefined;
  } catch {
    return undefined; // storage is blocked; the playground works without it
  }
}

/** Saves an edit, or forgets it when given undefined. */
export function writeSavedCode(entryId: string, code: string | undefined): void {
  try {
    if (code === undefined) {
      window.localStorage.removeItem(storageKeyOf(entryId));
    } else {
      window.localStorage.setItem(storageKeyOf(entryId), code);
    }
  } catch {
    // storage is blocked or full; the edit lasts until the page closes
  }
}
