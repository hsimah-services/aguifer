import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["cli/**/*.test.ts", "ui/**/*.test.{ts,tsx}", "entries/**/*.test.{ts,tsx}"],
    // Syntax highlighting makes some UI tests take seconds, and far longer on a busy machine.
    testTimeout: 30_000,
  },
});
