#!/usr/bin/env node
// Thin launcher. The CLI is TypeScript run directly via Node's native type stripping (Node >= 24),
// so there is no build step. Repo location is resolved from this file's real path, never from cwd.
import { runCli } from "../src/main.ts";

process.exitCode = await runCli(process.argv.slice(2));
