// Test-only static file host for the production output.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
const root = path.resolve("dist");
const notFound = await readFile(path.join(root, "404.html"));
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".xml": "application/xml",
};
// Exercise the exact static redirect rules shipped to Cloudflare Pages.
const redirects = new Map(
  (await readFile(path.join(root, "_redirects"), "utf8"))
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const [source, destination, status] = line.split(/\s+/);
      return [source, { destination, status: Number(status) }];
    }),
);
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const redirect = redirects.get(url.pathname);
    if (redirect) {
      res.writeHead(redirect.status, {
        location: redirect.destination + url.search,
      });
      res.end();
      return;
    }
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    const file = path.resolve(root, "." + pathname);
    if (!file.startsWith(root + path.sep)) throw Error();
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type": types[path.extname(file)] ?? "text/plain",
    });
    res.end(body);
  } catch {
    if (req.headers.accept?.includes("text/html")) {
      res.writeHead(404, { "content-type": "text/html" });
      res.end(notFound);
    } else {
      res.writeHead(404);
      res.end();
    }
  }
}).listen(4410, "127.0.0.1");
