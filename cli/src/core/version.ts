export function compareSemanticVersions(left: string, right: string): number {
  const leftParts = left.split(".").map(Number);
  const rightParts = right.split(".").map(Number);
  for (let partIndex = 0; partIndex < 3; partIndex += 1) {
    const difference = (leftParts[partIndex] ?? 0) - (rightParts[partIndex] ?? 0);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

export function highestSemanticVersion(versions: readonly string[]): string | undefined {
  return [...versions].sort(compareSemanticVersions).at(-1);
}
