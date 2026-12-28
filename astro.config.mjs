import { defineConfig } from "astro/config";
import site from "./src/config/site.json" with { type: "json" };
import hosting from "./vercel.json" with { type: "json" };
import { writeFile } from "node:fs/promises";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  site: process.env.SITE_URL || site.origin,
  output: "static",
  redirects: Object.fromEntries(
    hosting.redirects.map(({ source, destination }) => [
      source,
      { status: 308, destination },
    ]),
  ),
  integrations: [
    {
      name: "cloudflare-pages-static-config",
      hooks: {
        "astro:build:done": async ({ dir }) => {
          const lines = hosting.redirects.flatMap(({ source, destination }) =>
            [source, source.slice(0, -1)].map(
              (path) => path + " " + destination + " 308",
            ),
          );
          const headers = hosting.headers.map(({ source, headers }) =>
            [
              source.replace("(.*)", "*"),
              ...headers.map(({ key, value }) => `  ${key}: ${value}`),
            ].join("\n"),
          );
          await Promise.all([
            writeFile(new URL("_redirects", dir), lines.join("\n") + "\n"),
            writeFile(new URL("_headers", dir), headers.join("\n\n") + "\n"),
          ]);
        },
      },
    },
  ],
  devToolbar: { enabled: false },
  vite: { plugins: [tailwind()] },
});
