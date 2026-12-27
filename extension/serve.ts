import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";
import { resolveRepositoryRoot } from "../cli/src/core/repository.ts";

/** Stands in for Artechive: serves `dist/extension/` at a mount, with the Content Security Policy Artechive sends. */
const contentSecurityPolicy = "default-src 'self' 'unsafe-inline' data: blob:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'";

const contentTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

const { values } = parseArgs({ options: { mount: { type: "string", default: "/agua" }, port: { type: "string", default: "4180" } } });
const { mount } = values;
const extensionDirectory = path.join(resolveRepositoryRoot(), "dist/extension");

if (!existsSync(path.join(extensionDirectory, "index.html"))) {
  console.error("dist/extension/ is not built. Run `npm run extension:build` first.");
  process.exit(1);
}

function findFile(urlPath: string): string | undefined {
  const relativePath = urlPath.slice(mount.length + 1) || "index.html";
  const filePath = path.join(extensionDirectory, relativePath);
  const isInsideExtension = filePath.startsWith(extensionDirectory + path.sep);
  return isInsideExtension && existsSync(filePath) && statSync(filePath).isFile() ? filePath : undefined;
}

function decodePath(requestUrl: string): string | undefined {
  try {
    return decodeURIComponent(new URL(requestUrl, "http://localhost").pathname);
  } catch {
    return undefined;
  }
}

const server = createServer((request, response) => {
  response.setHeader("Content-Security-Policy", contentSecurityPolicy);
  const urlPath = decodePath(request.url ?? "/");

  if (urlPath === mount) {
    response.writeHead(301, { Location: `${mount}/` }).end();
    return;
  }
  if (urlPath === "/") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(`<!doctype html><title>Library stand-in</title><p>Artechive's library would be here. <a href="${mount}/">Aguifer</a></p>`);
    return;
  }
  const filePath = urlPath?.startsWith(`${mount}/`) ? findFile(urlPath) : undefined;
  if (filePath === undefined) {
    response.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
    return;
  }
  response.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath)] ?? "application/octet-stream" }).end(readFileSync(filePath));
});

server.listen(Number(values.port), "127.0.0.1", () => {
  console.log(`Serving dist/extension/ at http://127.0.0.1:${values.port}${mount}/`);
});
