import react from "@vitejs/plugin-react";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { defineConfig, type Plugin } from "vite";

/**
 * Brotli and gzip copies of the built JS, CSS, SVG and JSON next to each file, made once at build time. The agent API
 * (@fastify/static `preCompressed`) and the web container (nginx `gzip_static`) send the copy the browser accepts, so
 * nothing is compressed per request. Without these the start file went out uncompressed (about 2.9 MB).
 */
function precompress(): Plugin {
  return {
    name: "npati-precompress",
    apply: "build",
    enforce: "post",
    async writeBundle(options, bundle) {
      const directory = options.dir ?? path.resolve("dist");
      await Promise.all(Object.entries(bundle).map(async ([fileName, output]) => {
        if (!/\.(?:js|mjs|css|svg|json)$/.test(fileName)) return;
        const content = Buffer.from(output.type === "chunk" ? output.code : output.source);
        if (content.length < 1024) return;
        const target = path.join(directory, fileName);
        const brotli = brotliCompressSync(content, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: content.length } });
        const gzip = gzipSync(content, { level: 9 });
        await Promise.all([
          brotli.length < content.length ? writeFile(`${target}.br`, brotli) : undefined,
          gzip.length < content.length ? writeFile(`${target}.gz`, gzip) : undefined,
        ]);
      }));
    },
  };
}

export default defineConfig({
  plugins: [react(), precompress()],
  build: {
    // Vite 8 raised its default browser target (Safari 16.4, Chrome 111, Firefox 114). The app keeps supporting the
    // browsers it supported on Vite 7 (its "baseline-widely-available" target at the time).
    target: ["chrome107", "edge107", "firefox104", "safari16"],
  },
  server: {
    port: 3000,
    proxy: {
      "/api": {
        target: process.env.VITE_AGENT_API_URL ?? "http://localhost:3001",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
