import assert from "node:assert/strict";
import { test } from "node:test";

const docs = "https://developer.sumup.com";
const mcp = "https://mcp.sumup.com";
const endpoints = [`${mcp}/mcp`, `${mcp}/docs/mcp`];
const icon = `${mcp}/mcp/icon.png`;

async function read(url, ...types) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, `${url} returned ${response.status}`);
  const type = response.headers.get("content-type")?.split(";")[0];
  assert.ok(types.includes(type), `${url} returned ${type}`);
  return response;
}

for (const host of [docs, mcp]) {
  test(`${host} catalogs advertise both MCP servers`, async () => {
    const catalogs = await Promise.all(
      ["ai-catalog.json", "ard.json"].map(async (name) => {
        const response = await read(
          `${host}/.well-known/${name}`,
          "application/ai-catalog+json",
          "application/json",
        );
        return response.json();
      }),
    );
    assert.deepEqual(catalogs[0], catalogs[1]);
    for (const endpoint of endpoints) {
      const url = `${endpoint}/server-card`;
      assert.ok(
        catalogs[0].entries.some((entry) => entry.url === url),
        `Missing ${url}`,
      );
    }
  });
}

for (const endpoint of endpoints) {
  test(`${endpoint} card points to its endpoint and icon`, async () => {
    const card = await (
      await read(`${endpoint}/server-card`, "application/mcp-server-card+json")
    ).json();
    assert.ok(card.remotes.some((remote) => remote.url === endpoint));
    assert.ok(card.icons.some((image) => image.src === icon));
  });
}

test("MCP icon is a PNG", async () => {
  const bytes = await (await read(icon, "image/png")).bytes();
  assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});

test("OAuth metadata identifies the public MCP resource", async () => {
  const metadata = await (
    await read(
      `${mcp}/.well-known/oauth-protected-resource/mcp`,
      "application/json",
    )
  ).json();
  assert.equal(metadata.resource, `${mcp}/mcp`);
  assert.ok(metadata.authorization_servers.includes("https://auth.sumup.com"));
});

test("developer catalog links to the published OpenAPI contract", async () => {
  const catalog = await (
    await read(`${docs}/.well-known/api-catalog`, "application/linkset+json")
  ).json();
  const url = `${docs}/openapi.json`;
  assert.ok(
    catalog.linkset.some((item) =>
      item["service-desc"]?.some((link) => link.href === url),
    ),
  );
  const spec = await (
    await read(url, "application/json", "application/vnd.oai.openapi+json")
  ).json();
  assert.ok(Object.keys(spec.paths).length > 0);
});

for (const host of [
  "www.sumup.com",
  "developer.sumup.com",
  "api.sumup.com",
  "virtual-solo.sumup.com",
]) {
  test(`${host} publishes a current security contact`, async () => {
    const response = await read(
      `https://${host}/.well-known/security.txt`,
      "text/plain",
    );
    const file = await response.text();
    assert.match(file, /^Contact: \S+/m);
    assert.ok(file.split(/\r?\n/).includes(`Canonical: ${response.url}`));
    const expires = file.match(/^Expires: (\S+)/m)?.[1];
    assert.ok(
      Date.parse(expires) > Date.now(),
      `Invalid or expired date: ${expires}`,
    );
  });
}

test("support sitemap lists public articles", async () => {
  const response = await read(
    "https://help.sumup.com/api/sitemap",
    "application/xml",
    "text/xml",
  );
  assert.match(
    await response.text(),
    /<loc>https:\/\/help\.sumup\.com\/[^/]+\/articles\//,
  );
});
