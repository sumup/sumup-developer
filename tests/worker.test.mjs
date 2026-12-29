import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { preview } from "astro";
import { builtAssetsDirectory } from "../scripts/lib/rendered-site.mjs";

let server;
let origin;
before(
  async () => {
    server = await preview({ server: { host: "127.0.0.1", port: 0 } });
    origin = `http://127.0.0.1:${server.server.address().port}`;
  },
  { timeout: 30_000 },
);
after(() => server?.stop(), { timeout: 10_000 });

function fetchWorker(path, options) {
  return fetch(new URL(path, origin), options);
}

describe("built documentation Worker", { timeout: 60_000 }, () => {
  it("publishes search titles and plain text descriptions by page path", async () => {
    const response = await fetchWorker("/search-metadata.json");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^application\/json/);
    const body = await response.text();
    // The docs client accepts responses up to 1 MiB.
    assert.ok(Buffer.byteLength(body) <= 1 << 20);
    const pages = JSON.parse(body);
    assert.equal(pages["/online-payments/testing/"].title, "Testing");
    assert.match(
      pages["/online-payments/testing/"].description,
      /^Test online card payments/,
    );
    assert.match(
      pages["/changelog/android-tap-to-pay-0150/"].description,
      /^New events of the payment process/,
    );
    assert.deepEqual(pages["/changelog/online-payments-test-cards/"], {
      title: "Online Payments Test Cards",
      description:
        "We have updated sandbox testing for Online Payments to use a dedicated set of test cards.",
    });
  });

  it("negotiates the published Markdown at page URLs", async () => {
    for (const [path, title] of [
      ["/", "SumUp Developer"],
      ["/get-started/", "Get started"],
      ["/api/checkouts/process/", "Process a checkout"],
      ["/changelog/", "Changelog"],
      ["/changelog/sumup-mcp/", "Connect your AI assistant"],
      ["/changelog/tags/android/2/", "Android Changelog"],
    ]) {
      const html = await fetchWorker(path);
      assert.equal(html.status, 200);
      assert.match(html.headers.get("content-type"), /^text\/html/);
      assert.match(html.headers.get("vary"), /\baccept\b/i);
      await html.body.cancel();

      const markdown = await fetchWorker(path, {
        headers: { Accept: "text/markdown, */*;q=0.8" },
        redirect: "manual",
      });
      assert.equal(markdown.status, 200);
      assert.match(markdown.headers.get("content-type"), /^text\/markdown/);
      assert.match(markdown.headers.get("vary"), /\baccept\b/i);
      const body = await markdown.text();
      assert(body.includes(title));
      assert.doesNotMatch(body, /<!doctype html>|<astro-island/i);
      if (path === "/changelog/") {
        assert.match(
          body,
          /^- \d{4}-\d{2}-\d{2} \[.+\]\(\/changelog\/[^/]+\/index\.md\)$/m,
        );
        assert.match(body, /\[Next page\]\(\/changelog\/2\/index\.md\)/);
        assert.doesNotMatch(body, /^(## |```)/m);
      }
      if (path === "/changelog/sumup-mcp/") {
        assert.match(body, /```bash\ncodex mcp add/);
        assert.match(body, /Claude Code/);
        assert.doesNotMatch(body, /import .*@components|<TabItem/);
      }
      assert.equal(body, await (await fetchWorker(`${path}index.md`)).text());
    }
  });

  it("honors Accept weights and keeps conditional requests representation-specific", async () => {
    const path = "/get-started/";
    for (const accept of [
      "text/markdown;q=0",
      "text/markdown,text/html",
      "text/markdown,*/*",
      "text/markdown;q=0.8,text/html;q=0.1,text/*",
      "text/markdown,text/html;q=invalid",
      "text/markdown;q=0.5,text/html",
    ]) {
      const html = await fetchWorker(path, { headers: { Accept: accept } });
      assert.match(html.headers.get("content-type"), /^text\/html/);
      await html.body.cancel();
    }

    const headers = { Accept: "text/markdown" };
    const markdown = await fetchWorker(path, { method: "HEAD", headers });
    assert.equal(markdown.status, 200);
    assert.match(markdown.headers.get("content-type"), /^text\/markdown/);
    assert.equal(await markdown.text(), "");
    const etag = markdown.headers.get("etag");
    assert(etag);
    const unchanged = await fetchWorker(path, {
      headers: { ...headers, "If-None-Match": etag },
    });
    assert.equal(unchanged.status, 304);
    assert.match(unchanged.headers.get("vary"), /\baccept\b/i);
    const html = await fetchWorker(path, {
      headers: { Accept: "text/html", "If-None-Match": etag },
    });
    assert.equal(html.status, 200);
    assert.notEqual(html.headers.get("etag"), etag);
    await html.body.cancel();
  });

  it("serves the agent start document as cross-origin Markdown", async () => {
    const response = await fetchWorker("/start.md");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^text\/markdown/);
    assert.equal(response.headers.get("access-control-allow-origin"), "*");
    assert.match(response.headers.get("x-robots-tag"), /noindex/);
    const markdown = await response.text();
    assert(
      (
        await readFile(join(builtAssetsDirectory, "ai/start/index.md"), "utf8")
      ).includes(markdown.trim()),
    );
    assert.match(markdown, /^Use these instructions/);
    assert.match(markdown, /https:\/\/mcp\.sumup\.com\/mcp/);
    assert.match(markdown, /https:\/\/developer\.sumup\.com\/llms\.txt/);
  });

  it("serves API pages and Markdown containing every SDK sample", async () => {
    const page = await fetchWorker("/api/checkouts/process/");
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Process a checkout/);
    const markdown = await fetchWorker("/api/checkouts/process/index.md");
    assert.equal(markdown.status, 200);
    const text = await markdown.text();
    for (const [sdk, language] of [
      ["CLI", "bash"],
      ["JavaScript", "typescript"],
      [".NET", "csharp"],
      ["Java", "java"],
      ["Python", "python"],
      ["PHP", "php"],
      ["Go", "go"],
      ["Rust", "rust"],
      ["cURL", "bash"],
    ]) {
      assert(
        text.includes(`### ${sdk}\n\n\`\`\`${language}\n`),
        `Missing ${sdk} sample`,
      );
    }
  });

  it("redirects the API specification to the original public contract", async () => {
    const response = await fetchWorker("/api/openapi.json", {
      headers: { Accept: "text/markdown" },
      redirect: "manual",
    });
    assert.equal(response.status, 301);
    assert.equal(
      new URL(response.headers.get("location"), "https://developer.sumup.com")
        .pathname,
      "/openapi.json",
    );
    const contract = await fetchWorker("/openapi.json", {
      headers: { Accept: "text/markdown" },
    });
    assert.equal(contract.status, 200);
    assert.deepEqual(
      await contract.json(),
      JSON.parse(await readFile("openapi.json", "utf8")),
    );
  });

  it("returns Markdown recovery links for missing documentation", async () => {
    const path = "/api/not-a-real-operation/";
    for (const response of [
      await fetchWorker(path, { headers: { Accept: "text/markdown" } }),
      await fetchWorker(`${path}index.md`),
    ]) {
      assert.equal(response.status, 404);
      assert.match(response.headers.get("content-type"), /^text\/markdown/);
      assert.match(await response.text(), /\(\/llms\.txt\)/);
    }
    const html = await fetchWorker(path);
    assert.equal(html.status, 404);
    assert.match(html.headers.get("content-type"), /^text\/html/);
    assert.match(html.headers.get("vary"), /\baccept\b/i);
    await html.body.cancel();
  });

  it("redirects legacy URLs directly to the current page and format", async () => {
    for (const [from, to, status] of [
      ["/online-payments/plugins/", "/plugins/", 301],
      ["/ai-features/", "/ai/", 301],
      ["/ai-features/setup/index.md", "/ai/setup/index.md", 301],
      [
        "/developer-resources/authorization/oauth",
        "/resources/authorization/oauth/",
        301,
      ],
      [
        "/developer-resources/errors/index.mdx",
        "/resources/errors/index.mdx",
        301,
      ],
      ["/resources/open-banking/", "/open-banking/", 301],
      ["/docs/online-payments/features/open-banking/", "/open-banking/", 302],
      ["/tools/ai/setup/index.md", "/ai/setup/index.md", 301],
      ["/tools/account/roles/", "/resources/account/roles/", 301],
      ["/tools/authorization/oauth", "/resources/authorization/oauth/", 301],
      ["/tools/errors/", "/resources/errors/", 301],
      ["/getting-started/", "/get-started/", 302],
      ["/tools/llms/plugins/", "/agent-setup/", 301],
      ["/tools/llms/plugins/index.md", "/agent-setup/index.md", 301],
      ["/tools/llms/agent-toolkit/index.mdx", "/ai/mcp-server/index.mdx", 301],
      ["/tools/llms/agent-skills/", "/ai/agent-skills/", 301],
      ["/docs/single-payment/", "/online-payments/checkouts/", 302],
      [
        "/online-payments/guides/single-payment/index.md",
        "/online-payments/checkouts/index.md",
        302,
      ],
      ["/problem/401-invalid-token", "/problem/invalid-token/", 302],
      [
        "/docs/problem/problem/404-checkout-not-found",
        "/problem/checkout-not-found/",
        302,
      ],
      ["/docs/online-payments/plugins/wix/", "/plugins/wix/", 301],
    ]) {
      const response = await fetchWorker(from, { redirect: "manual" });
      assert.equal(response.status, status, from);
      assert.equal(
        new URL(response.headers.get("location"), origin).href,
        new URL(to, origin).href,
        from,
      );
      const target = await fetchWorker(to, { redirect: "manual" });
      assert.equal(target.status, 200, to);
      await target.body.cancel();
    }
  });

  it("serves both discovery catalogs with the AI catalog media type", async () => {
    for (const name of ["ai-catalog.json", "ard.json"]) {
      const response = await fetchWorker(`/.well-known/${name}`);
      assert.equal(response.status, 200);
      assert.equal(
        response.headers.get("content-type"),
        "application/ai-catalog+json",
      );
      await response.body.cancel();
    }
  });

  it("serves the Web Bot Auth directory without a redirect", async () => {
    const response = await fetchWorker(
      "/.well-known/http-message-signatures-directory",
      { redirect: "manual" },
    );
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("content-type"),
      "application/http-message-signatures-directory+json",
    );
    assert.equal(response.headers.get("cache-control"), "no-store");

    const { keys } = await response.json();
    assert(Array.isArray(keys));
    for (const key of keys) {
      assert.equal(key.kty, "OKP");
      assert.equal(key.crv, "Ed25519");
      assert.match(key.x, /^[A-Za-z0-9_-]{43}$/);
      assert(!("d" in key));
    }
    if (keys.length > 0) {
      assert(response.headers.has("signature-input"));
      assert(response.headers.has("signature"));
    }
  });

  it("redirects discovery files to their canonical URLs", async () => {
    for (const [path, url] of [
      [
        "/.well-known/security.txt",
        "https://www.sumup.com/.well-known/security.txt",
      ],
      [
        "/.well-known/mcp/server-card.json",
        "https://mcp.sumup.com/mcp/server-card",
      ],
      [
        "/.well-known/mcp/docs-server-card.json",
        "https://mcp.sumup.com/docs/mcp/server-card",
      ],
    ]) {
      const response = await fetchWorker(path, { redirect: "manual" });
      assert.equal(response.status, 301);
      assert.equal(response.headers.get("location"), url);
    }
  });

  it("redirects the retired contact page to SumUp", async () => {
    for (const path of ["/contact", "/contact/"]) {
      const response = await fetchWorker(path, { redirect: "manual" });
      assert.equal(response.status, 301);
      assert.equal(
        response.headers.get("location"),
        "https://www.sumup.com/contact/",
      );
    }
  });

  it("does not serve Nimbus MCP routes", async () => {
    assert.equal((await fetchWorker("/mcp/server-card")).status, 404);
    const response = await fetchWorker("/mcp", { method: "POST" });
    assert([404, 405].includes(response.status));
  });
});
