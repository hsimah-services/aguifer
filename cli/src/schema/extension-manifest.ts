import { z } from "zod";
import { semanticVersionPattern } from "./entry.ts";

/** `extension.json`, the manifest Artechive requires. Unknown fields are errors there, so they are errors here too. */
export const extensionManifestSchema = z.strictObject({
  manifestVersion: z.literal(1),
  name: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be lowercase kebab-case"),
  version: z.string().regex(semanticVersionPattern, "must be MAJOR.MINOR.PATCH"),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  defaultMount: z.string().regex(/^\/[a-z0-9]+(-[a-z0-9]+)*$/, "must be / plus one lowercase kebab-case segment"),
  source: z.strictObject({ repository: z.string(), commit: z.string() }).optional(),
});

export type ExtensionManifest = z.infer<typeof extensionManifestSchema>;
