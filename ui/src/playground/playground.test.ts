import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { findEntry } from "../data.ts";
import type { UiEntry } from "../../../cli/src/core/ui-data.ts";
import { buildWorkerSource } from "./compile.ts";
import { findPlaygroundSnippet, type PlaygroundSnippet } from "./example.ts";
import { renderSandboxDocument, type SandboxMessage } from "./sandbox.ts";

const removeByKeyEntry = findEntry("collections/remove-by-key") as UiEntry;
const snippet = findPlaygroundSnippet(removeByKeyEntry) as PlaygroundSnippet;

/** Runs the Worker script with a stand-in for the Worker's global scope, until the example settles. */
function runWorkerSource(workerSource: string): Promise<SandboxMessage[]> {
  return new Promise((resolve) => {
    const messages: SandboxMessage[] = [];
    const self = {
      addEventListener: () => undefined,
      postMessage(message: SandboxMessage) {
        messages.push(message);
        if (message.kind !== "output") resolve(messages);
      },
    };
    runInNewContext(workerSource, { self, console: {} });
  });
}

const runExample = (exampleCode: string) => runWorkerSource(buildWorkerSource(snippet, exampleCode));

describe("findPlaygroundSnippet", () => {
  it("imports the entrypoint and calls it with the first shared vector", () => {
    expect(snippet.exampleCode).toContain('import { removeByKey } from "./removeByKey.ts";');
    expect(snippet.exampleCode).toContain('removeByKey(\n  {"a":1,"b":2,"c":3},\n  ["b"],\n)');
  });

  it("skips vectors that are not plain JSON arguments", () => {
    const cases = removeByKeyEntry.vectors?.cases ?? [];
    const notPlain = cases.filter((vectorCase) => vectorCase.tags.includes("iterable") || vectorCase.tags.includes("prototype-safety"));
    const plain = cases.filter((vectorCase) => vectorCase.name === "keeps null values");
    const vectors = { ...removeByKeyEntry.vectors!, cases: [...notPlain, ...plain] };

    expect(findPlaygroundSnippet({ ...removeByKeyEntry, vectors })?.exampleCode).toContain("Shared vector: keeps null values");
  });

  it("is only offered to entries with shared vectors", () => {
    expect(findPlaygroundSnippet(findEntry("react/use-boolean") as UiEntry)).toBeUndefined();
  });
});

describe("the Worker script", () => {
  it("runs the example against the real snippet", async () => {
    expect(await runExample(snippet.exampleCode)).toEqual([{ kind: "output", level: "log", text: '{"a": 1, "c": 3}' }, { kind: "finished" }]);
  });

  it("strips types and supports top-level await", async () => {
    expect(await runExample("const wait: Promise<number> = Promise.resolve(2);\nconsole.warn('got', await wait as number);")).toEqual([
      { kind: "output", level: "warn", text: "got 2" },
      { kind: "finished" },
    ]);
  });

  it("reports thrown errors and unknown imports", async () => {
    expect(await runExample('throw new TypeError("boom");')).toEqual([{ kind: "output", level: "error", text: "TypeError: boom" }, { kind: "failed" }]);
    expect(await runExample('import { z } from "zod";\nconsole.log(z);')).toMatchObject([{ level: "error", text: expect.stringContaining('Cannot import "zod"') }, { kind: "failed" }]);
  });

  it("caps output, so a logging loop cannot flood the page", async () => {
    const messages = await runExample("for (let count = 0; count < 5000; count += 1) console.log(count);");
    expect(messages).toHaveLength(502);
    expect(messages.at(-2)).toMatchObject({ level: "warn", text: expect.stringContaining("first 500 lines") });
  });

  it("still shows an error thrown after the output cap", async () => {
    const messages = await runExample('for (let count = 0; count < 600; count += 1) console.log(count);\nthrow new Error("late");');
    expect(messages.at(-2)).toEqual({ kind: "output", level: "error", text: "Error: late" });
  });

  it("formats collections, cycles and deep values", async () => {
    const messages = await runExample("const loop: any = { list: [1, 'two'], map: new Map([['k', new Set([3n])]]) };\nloop.self = loop;\nconsole.log(loop, undefined, null);");
    expect(messages[0]).toMatchObject({ text: '{"list": [1, "two"], "map": Map {"k" => Set {3n}}, "self": [Circular]} undefined null' });
  });

  it("throws on a syntax error instead of running", () => {
    expect(() => buildWorkerSource(snippet, "const = 1;")).toThrow();
  });
});

describe("renderSandboxDocument", () => {
  it("escapes code that would close the script element", () => {
    const sandboxDocument = renderSandboxDocument('console.log("</script><script>alert(1)</script><!--")', "token");
    expect(sandboxDocument.match(/<\/script>/g)).toHaveLength(1);
    expect(sandboxDocument).not.toContain("<!--");
  });
});
