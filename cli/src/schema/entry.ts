import { z } from "zod";

export const supportedLanguages = ["typescript", "php", "hack", "csharp"] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];

export const semanticVersionPattern = /^\d+\.\d+\.\d+$/;

const semanticVersion = z.string().regex(semanticVersionPattern, "must be MAJOR.MINOR.PATCH");
const nonEmptyText = z.string().trim().min(1);
const languageSchema = z.enum(supportedLanguages);

/** A language implementation that exists as files inside the entry folder. */
export const writtenImplementationSchema = z.strictObject({
  /** Version of this one file. The `@snippet` tag in the file carries this version. */
  version: semanticVersion,
  /** Path of the implementation, relative to the entry folder. */
  file: nonEmptyText,
  /** Path of the idiomatic test file, relative to the entry folder. */
  test: nonEmptyText,
  /** Entry (contract) version whose shared vectors this implementation was verified against. */
  conformsTo: semanticVersion,
  /** Benchmark file, required when the entry makes `performance` claims. */
  bench: nonEmptyText.optional(),
  /** What the vectors call: an exported function (TypeScript) or `Class::method` (PHP). Defaults to camelCase of the slug. */
  entrypoint: nonEmptyText.optional(),
});

/** A language that already has an equivalent, so no wrapper is written. */
export const nativeImplementationSchema = z.strictObject({
  native: nonEmptyText,
});

export const implementationSchema = z.union([writtenImplementationSchema, nativeImplementationSchema]);

export const entrySchema = z
  .strictObject({
    /** `<category>/<slug>`; must equal the folder path under `entries/`. */
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/, "must be <category>/<slug> in kebab-case"),
    /** Contract version. Bumps when behaviour or the shared vectors change. */
    version: semanticVersion,
    summary: nonEmptyText,
    useWhen: z.array(nonEmptyText).min(1),
    notFor: z.array(nonEmptyText).default([]),
    aliases: z.array(nonEmptyText).default([]),
    /** Names of the vector `input` arguments, in call order. Required when the entry has `vectors.json`. */
    parameters: z.array(nonEmptyText).min(1).optional(),
    /** Runtime constraints, e.g. `{ react: ">=18" }`. */
    requires: z.record(z.string(), nonEmptyText).default({}),
    /** Languages this concept may be ported to (includes languages already implemented). */
    portableTo: z.array(languageSchema).min(1).optional(),
    portable: z.literal(false).optional(),
    /** Performance claims. Each one requires a benchmark per written implementation. */
    performance: z.array(nonEmptyText).optional(),
    implementations: z.partialRecord(languageSchema, implementationSchema),
    changelog: z.record(semanticVersion, nonEmptyText),
  })
  .superRefine((entry, context) => {
    const hasPortableTo = entry.portableTo !== undefined;
    const isMarkedNotPortable = entry.portable === false;
    if (hasPortableTo === isMarkedNotPortable) {
      context.addIssue({
        code: "custom",
        message: "set exactly one of `portableTo` or `portable: false`",
        path: ["portable"],
      });
    }
    if (Object.keys(entry.implementations).length === 0) {
      context.addIssue({ code: "custom", message: "at least one implementation is required", path: ["implementations"] });
    }
    if (Object.keys(entry.changelog).length === 0) {
      context.addIssue({ code: "custom", message: "changelog needs at least one version", path: ["changelog"] });
    }
  });

export type Entry = z.infer<typeof entrySchema>;
export type WrittenImplementation = z.infer<typeof writtenImplementationSchema>;
export type NativeImplementation = z.infer<typeof nativeImplementationSchema>;
export type Implementation = z.infer<typeof implementationSchema>;

export function isNativeImplementation(implementation: Implementation): implementation is NativeImplementation {
  return "native" in implementation;
}

export function implementedLanguages(entry: Entry): SupportedLanguage[] {
  return Object.keys(entry.implementations) as SupportedLanguage[];
}
