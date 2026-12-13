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
  it("serves the agent start document as cross-origin Markdown", async () => {
    const response = await fetchWorker("/start.md");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^text\/markdown/);
    assert.equal(response.headers.get("access-control-allow-origin"), "*");
    assert.match(response.headers.get("x-robots-tag"), /noindex/);
    const markdown = await response.text();
    assert(
      (
        await readFile(
          join(builtAssetsDirectory, "tools/ai/start/index.md"),
          "utf8",
        )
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
      redirect: "manual",
    });
    assert.equal(response.status, 301);
    assert.equal(
      new URL(response.headers.get("location"), "https://developer.sumup.com")
        .pathname,
      "/openapi.json",
    );
    const contract = await fetchWorker("/openapi.json");
    assert.equal(contract.status, 200);
    assert.deepEqual(
      await contract.json(),
      JSON.parse(await readFile("openapi.json", "utf8")),
    );
  });

  it("returns 404 for a missing API operation", async () => {
    const response = await fetchWorker("/api/not-a-real-operation/");
    assert.equal(response.status, 404);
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

  it("serves the A2A Agent Card and accepts messages at its advertised interface", async () => {
    const response = await fetchWorker("/.well-known/agent-card.json", {
      redirect: "manual",
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^application\/json/);
    assert.equal(response.headers.get("access-control-allow-origin"), "*");
    const card = await response.json();
    assert(card.name && card.version && card.description);
    assert.equal(card.capabilities.streaming, false);
    assert(card.skills.length > 0);
    for (const skill of card.skills) {
      assert(skill.id && skill.name && skill.description && skill.tags.length);
    }

    const [service] = card.supportedInterfaces;
    assert.equal(service.protocolBinding, "JSONRPC");
    const endpoint = new URL(service.url);
    assert.equal(endpoint.origin, "https://developer.sumup.com");
    const reply = await fetchWorker(endpoint.pathname, {
      method: "POST",
      redirect: "manual",
      headers: {
        "Content-Type": "application/json",
        "A2A-Version": service.protocolVersion,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "agent-card-test",
        method: "SendMessage",
        params: {
          message: {
            messageId: "test-message",
            role: "ROLE_USER",
            parts: [{ text: "Where can I find the SumUp API docs?" }],
          },
        },
      }),
    });
    assert.equal(reply.status, 200);
    const { jsonrpc, id, result } = await reply.json();
    assert.equal(jsonrpc, "2.0");
    assert.equal(id, "agent-card-test");
    assert.equal(result.message.role, "ROLE_AGENT");
    assert(result.message.contextId);
    assert.match(
      result.message.parts[0].text,
      /https:\/\/developer\.sumup\.com\/openapi\.json/,
    );
  });

  it("serves documentation MCP metadata and operation Markdown", async () => {
    const card = await fetchWorker("/mcp/server-card");
    assert.equal(card.status, 200);
    assert.match(card.headers.get("content-type"), /json/);
    const rpc = async (id, method, params) => {
      const response = await fetchWorker("/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
      });
      assert.equal(response.status, 200);
      const message = await response.json();
      assert.equal(message.error, undefined);
      return message.result;
    };
    await rpc(1, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "docs-smoke-test", version: "1.0.0" },
    });
    const tools = await rpc(2, "tools/list", {});
    for (const name of ["get_page", "list_pages"])
      assert(tools.tools.some((tool) => tool.name === name));
    const listing = await rpc(3, "tools/call", {
      name: "list_pages",
      arguments: { section: "api" },
    });
    assert(!listing.isError);
    assert(JSON.parse(listing.content[0].text).pages.length > 0);
    const result = await rpc(4, "tools/call", {
      name: "get_page",
      arguments: { url: "/api/checkouts/process/" },
    });
    assert(!result.isError);
    const page = JSON.parse(result.content[0].text);
    assert.match(page.content, /Process a checkout/);
    assert.match(page.content, /```php\n/);
  });
});
