// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "./App.tsx";

function renderAt(hash: string) {
  window.location.hash = hash;
  return render(<App logoUrl="logo.svg" />);
}

beforeEach(() => {
  window.location.hash = "";
});
afterEach(cleanup);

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
