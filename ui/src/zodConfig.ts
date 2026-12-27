import { z } from "zod";

// Zod otherwise probes for `new Function`, which Artechive's Content Security Policy logs as a violation.
// This only works if it runs before any schema is created, so main.tsx imports this module first.
z.config({ jitless: true });
