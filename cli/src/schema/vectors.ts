import { z } from "zod";
import { supportedLanguages } from "./entry.ts";

const semanticVersion = z.string().regex(/^\d+\.\d+\.\d+$/, "must be MAJOR.MINOR.PATCH");
const nonEmptyText = z.string().trim().min(1);

export const vectorCaseSchema = z
  .strictObject({
    name: nonEmptyText,
    /** Contract version that introduced this case. Informational; lets a runner scope an older port. */
    since: semanticVersion.optional(),
    /** Free-form labels such as `edge`, `immutability`, `prototype-safety`. */
    tags: z.array(nonEmptyText).default([]),
    /** Named arguments. Non-JSON values use the tagged encoding in docs/CONVENTIONS.md. */
    input: z.record(z.string(), z.unknown()),
    expected: z.unknown().optional(),
    /** Name of an error/exception category the call must raise instead of returning. */
    expectedError: nonEmptyText.optional(),
    /** Languages that cannot meaningfully run this case, each with a reason. */
    skip: z.array(z.strictObject({ language: z.enum(supportedLanguages), reason: nonEmptyText })).default([]),
  })
  .superRefine((vectorCase, context) => {
    const hasExpected = vectorCase.expected !== undefined;
    const hasExpectedError = vectorCase.expectedError !== undefined;
    if (hasExpected === hasExpectedError) {
      context.addIssue({ code: "custom", message: "set exactly one of `expected` or `expectedError`", path: ["expected"] });
    }
  });

export const vectorsFileSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    /** Entry id these vectors belong to. */
    entry: nonEmptyText,
    /** Must equal the entry's contract version. */
    version: semanticVersion,
    cases: z.array(vectorCaseSchema).min(1),
  })
  .superRefine((vectorsFile, context) => {
    const seenNames = new Set<string>();
    vectorsFile.cases.forEach((vectorCase, caseIndex) => {
      if (seenNames.has(vectorCase.name)) {
        context.addIssue({ code: "custom", message: `duplicate case name "${vectorCase.name}"`, path: ["cases", caseIndex, "name"] });
      }
      seenNames.add(vectorCase.name);
    });
  });

export type VectorCase = z.infer<typeof vectorCaseSchema>;
export type VectorsFile = z.infer<typeof vectorsFileSchema>;
