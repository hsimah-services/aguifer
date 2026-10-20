import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const uiRoot = fileURLToPath(new URL(".", import.meta.url));
const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  root: uiRoot,
  // Relative base so the static build works from any path (e.g. GitHub Pages project sites).
  base: "./",
  plugins: [react()],
  // Entries, assets and the CLI search live outside ui/, and are imported directly.
  server: { fs: { allow: [repositoryRoot] } },
  build: { outDir: "dist", emptyOutDir: true },
});
