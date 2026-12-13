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
      // Canonical page URLs end in a slash. Other assets still go straight to asset serving.
      runWorkerFirst: ["/", "/*/", "/robots.txt", "/mcp", "/mcp/*"],
    },
    domains: ["developer.sumup.com"],
  },
});
