const frontmatterPattern = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export type SplitMarkdown = {
  frontmatterYaml: string;
  body: string;
};

/** Splits a markdown document into its leading `---` YAML block and the remaining body. */
export function splitFrontmatter(markdown: string): SplitMarkdown | undefined {
  const match = frontmatterPattern.exec(markdown);
  if (match === null) {
    return undefined;
  }
  return { frontmatterYaml: match[1] ?? "", body: match[2] ?? "" };
}
