import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "developer-sumup-com",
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
      runWorkerFirst: ["/robots.txt", "/mcp", "/mcp/*", "/a2a"],
    },
    domains: ["developer.sumup.com"],
  },
});
