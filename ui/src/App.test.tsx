// @vitest-environment jsdom
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";

configure({ asyncUtilTimeout: 10_000 });

function renderAt(hash: string) {
  window.location.hash = hash;
  return render(<App logoUrl="logo.svg" />);
}

beforeEach(() => {
  window.location.hash = "";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("home", () => {
  it("lists every entry and filters with the same search as the CLI", () => {
    renderAt("#/");
    expect(screen.getByRole("link", { name: "collections/remove-by-key" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "react/use-boolean" })).toBeTruthy();

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "omit keys" } });

    expect(screen.getByRole("link", { name: "collections/remove-by-key" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "react/use-boolean" })).toBeNull();
  });

  it("says so when nothing matches", () => {
    renderAt("#/");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "kubernetes ingress" } });
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });
});

describe("entry page", () => {
  it("shows languages with their port status, including the ones not ported yet", () => {
    renderAt("#/collections/remove-by-key");
    const table = screen.getByRole("table");
    expect(within(table).getByRole("rowheader", { name: "typescript" })).toBeTruthy();
    expect(within(table).getByRole("rowheader", { name: "hack" })).toBeTruthy();
    expect(within(table).getAllByText("not ported").length).toBe(2);
  });

  it("runs the shared vectors against the real TypeScript source in the Spec tab", async () => {
    renderAt("#/collections/remove-by-key/spec");

    await waitFor(() => expect(screen.getByText(/14 of 14 passed in your browser/)).toBeTruthy());
    expect(screen.getByText("keeps an own __proto__ key as an ordinary entry")).toBeTruthy();
  });

  it("shows the source for each language and the agua add command", async () => {
    renderAt("#/collections/remove-by-key/code");
    expect(screen.getByText("typescript/removeByKey.ts")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "php" }));

    expect(screen.getByText("php/RemoveByKey.php")).toBeTruthy();
    expect(screen.getByText(/agua add collections\/remove-by-key --lang php/)).toBeTruthy();
  });

  it("renders the interactive demo and keeps the memoized child at one render", async () => {
    renderAt("#/react/use-boolean/demo");

    const toggleButton = await screen.findByRole("button", { name: /Toggle \(memoized child, rendered 1×\)/ });
    fireEvent.click(toggleButton);
    fireEvent.click(screen.getByRole("button", { name: "setFalse" }));
    fireEvent.click(screen.getByRole("button", { name: /Re-render the parent/ }));

    expect(screen.getByRole("button", { name: /rendered 1×/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Re-render the parent \(1\)/ })).toBeTruthy();
  });

  it("explains when an entry has no shared vectors", () => {
    renderAt("#/react/use-boolean/spec");
    expect(screen.getByText(/no shared vectors/)).toBeTruthy();
  });

  it("handles an unknown entry", () => {
    renderAt("#/nope/nothing");
    expect(screen.getByRole("heading", { name: /No entry/ })).toBeTruthy();
  });
});

describe("library link", () => {
  it("appears only when there is a library to go back to", () => {
    renderAt("#/");
    expect(screen.queryByRole("link", { name: "Library" })).toBeNull();
    cleanup();

    render(<App logoUrl="logo.svg" libraryUrl="/" />);
    expect(screen.getByRole("link", { name: "Library" }).getAttribute("href")).toBe("/");
  });
});

describe("recorded test run", () => {
  const commit = "0123456789abcdef0123456789abcdef01234567";
  const testResults = {
    schemaVersion: 1,
    commit,
    generatedAt: "2026-12-26T00:00:00Z",
    results: [
      {
        entryId: "react/use-boolean",
        language: "typescript",
        implementationVersion: "1.0.0",
        status: "failed",
        passed: 1,
        failed: 1,
        skipped: 0,
        cases: [{ name: "defaults to false", status: "passed" }, { name: "toggle inverts the value", status: "failed" }],
      },
    ],
  };
  const stubFetch = (response: Response) => vi.stubGlobal("fetch", vi.fn(async () => response));

  it("shows counts, cases and the short commit, also for entries without shared vectors", async () => {
    stubFetch(Response.json(testResults));
    renderAt("#/react/use-boolean/spec");

    expect(await screen.findByText(/1 passed, 1 failed, 0 skipped/)).toBeTruthy();
    expect(screen.getByText("0123456").getAttribute("title")).toBe(commit);
    expect(screen.getByText("toggle inverts the value")).toBeTruthy();
  });

  it("says there is none when the file is missing, answered by the dev server's HTML page, or lacks the entry", async () => {
    const missingResponses = [new Response("", { status: 404 }), new Response("<!doctype html>", { headers: { "content-type": "text/html" } }), Response.json({ ...testResults, results: [] })];
    for (const response of missingResponses) {
      stubFetch(response);
      renderAt("#/react/use-boolean/spec");
      expect(await screen.findByText("No recorded test run")).toBeTruthy();
      cleanup();
    }
  });

  it("does not present an unexpected file as a missing one", async () => {
    stubFetch(Response.json({ schemaVersion: 2 }));
    renderAt("#/react/use-boolean/spec");
    expect(await screen.findByText(/could not be read/)).toBeTruthy();
  });
});

describe("playground", () => {
  const storageKey = "aguifer:playground:collections/remove-by-key";
  const findEditor = async () => (await screen.findByLabelText("Your code")) as HTMLTextAreaElement;

  it("is a tab only on entries with a TypeScript implementation and shared vectors", () => {
    renderAt("#/collections/remove-by-key");
    expect(screen.getByRole("tab", { name: "Playground" })).toBeTruthy();
    cleanup();

    renderAt("#/react/use-boolean");
    expect(screen.queryByRole("tab", { name: "Playground" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Demo" })).toBeTruthy();
  });

  it("saves edits, restores them without running, and resets to the example", async () => {
    renderAt("#/collections/remove-by-key/playground");
    const exampleCode = (await findEditor()).value;
    fireEvent.change(await findEditor(), { target: { value: "while (true) {}" } });
    expect(window.localStorage.getItem(storageKey)).toBe("while (true) {}");
    cleanup();

    renderAt("#/collections/remove-by-key/playground");
    expect((await findEditor()).value).toBe("while (true) {}");
    expect(screen.getByText("Not run yet")).toBeTruthy();
    expect(document.querySelector("iframe")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect((await findEditor()).value).toBe(exampleCode);
    expect(window.localStorage.getItem(storageKey)).toBeNull();
  });

  it("runs in an iframe without this page's origin, and removes it when the tab closes", async () => {
    renderAt("#/collections/remove-by-key/playground");
    await findEditor();
    fireEvent.click(screen.getByRole("button", { name: "Run" }));

    expect(document.querySelector("iframe")?.getAttribute("sandbox")).toBe("allow-scripts");
    cleanup();
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("shows a syntax error without starting the sandbox", async () => {
    renderAt("#/collections/remove-by-key/playground");
    fireEvent.change(await findEditor(), { target: { value: "const = 1;" } });
    fireEvent.click(screen.getByRole("button", { name: "Run" }));

    expect(screen.getByText("Stopped with an error")).toBeTruthy();
    expect(document.querySelector("iframe")).toBeNull();
  });
});
