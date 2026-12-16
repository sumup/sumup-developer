import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "developer-sumup-com",
    entrypoint: "./src/worker.ts",
    compatibilityDate: "2026-08-04",
    compatibilityFlags: ["nodejs_compat"],
    workersDev: true,
    previewUrls: true,
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        invocationLogs: true,
      },
    },
    assets: {
      htmlHandling: "force-trailing-slash",
      notFoundHandling: "404-page",
      // Handle page negotiation and Markdown 404s. Other assets bypass the Worker.
      runWorkerFirst: [
        "/",
        "/*/",
        "/*/index.md",
        "/robots.txt",
        "/mcp",
        "/mcp/*",
      ],
    },
    domains: ["developer.sumup.com"],
  },
});
