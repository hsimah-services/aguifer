import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["cli/**/*.test.ts", "ui/**/*.test.{ts,tsx}", "entries/**/*.test.{ts,tsx}"],
  },
});
