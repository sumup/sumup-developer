import { beforeAll, expect, it, vi } from "vitest";
import {
  buildApiModel,
  getApiPageProps,
  getApiNav,
  getApiPageSlugs,
  renderApiPageMarkdown,
  type ApiModel,
  type JsonValue,
} from "@cloudflare/nimbus-docs/api";
import { markdownToMdast } from "satteri";
import source from "../../../openapi31.json";
import operationPaths from "./operationPaths.json";
import { createApiReference } from "./reference";
import { apiSidebar } from "./presentation";
import type { TagOverviewSource } from "./reference";

vi.mock("./codeSamples", () => ({
  getSdkCodeSamples: (operationId: string) => [
    {
      id: "rust",
      lang: "rust",
      label: "Rust",
      source: `sdk_request("${operationId}");`,
    },
  ],
}));
const operations = Object.values(
  source.paths as Record<string, Record<string, unknown>>,
)
  .flatMap(Object.values)
  .filter(
    (value): value is Record<string, unknown> =>
      typeof value === "object" && value !== null && "operationId" in value,
  );
let model: ApiModel;
let legacyLinks: Record<string, string>;
let tagOverviews: Record<string, TagOverviewSource>;

async function buildReference(input = source) {
  const reference = await createApiReference(input);
  const model = await buildApiModel({
    collection: "api",
    spec: reference.spec as unknown as Record<string, JsonValue>,
    requireOperationId: true,
    schemaPages: false,
    routes: {
      convention: "resource-action-v2",
      operations: reference.operations,
    },
    samples: { generate: ["curl"], keepGenerated: ["curl"] },
  });
  return { ...reference, model };
}

beforeAll(async () => {
  const original = JSON.stringify(source);
  ({ model, legacyLinks, tagOverviews } = await buildReference());
  expect(JSON.stringify(source)).toBe(original);
});

it("publishes structured deprecation notices in HTML and agent Markdown", async () => {
  const input = structuredClone(source);
  const operation = input.paths["/v0.1/checkouts"].get;
  const guide = "https://developer.sumup.com/resources/authorization/";
  Object.assign(operation, {
    "x-deprecation": {
      description: "Move to the new endpoint.",
      date: "2027-01-01",
      sunset: "2027-07-01T00:00:00Z",
      "successor-version": "/v2/checkouts",
      documentation: guide,
    },
  });
  const field = input.components.schemas.Member.properties.permissions;
  Object.assign(field, {
    "x-deprecation": {
      description: `Use \`roles\` instead. [Read the guide](${guide})`,
      documentation: guide,
    },
  });
  const original = JSON.stringify(input);
  const reference = await buildReference(input);
  expect(JSON.stringify(input)).toBe(original);

  const page = getApiPageProps(reference.model, operation.operationId);
  expect(page.deprecated).toBeFalsy();
  expect(page.description).toContain(operation.description);
  for (const output of [page.descriptionHtml, renderApiPageMarkdown(page)]) {
    expect(output).toContain("Move to the new endpoint.");
    expect(output).toContain("2027-01-01");
    expect(output).toContain("2027-07-01T00:00:00Z");
    expect(output).toContain("/v2/checkouts");
    expect(output).toContain(guide);
  }
  expect(page.descriptionHtml).toContain(`href="${guide}"`);

  const members = getApiPageProps(reference.model, "tags.Members");
  const [member] = reference.tagOverviews[members.href].coreObjects;
  const permissions = member.fields.find((item) => item.name === "permissions");
  expect(permissions?.deprecated).toBe(true);
  expect(permissions?.descriptionHtml).toContain(
    "Use <code>roles</code> instead.",
  );
  expect(permissions?.descriptionHtml?.split(guide)).toHaveLength(2);
  expect(renderApiPageMarkdown(members)).toContain("Use `roles` instead.");
});

it("keeps established operation URLs and passes SDK samples through to Nimbus", () => {
  const routes = new Map(
    getApiPageSlugs(model).map(({ coordinate, slug }) => [coordinate, slug]),
  );
  for (const [operationId, path] of Object.entries(operationPaths)) {
    expect(routes.get(operationId)).toBe(path);
  }
  for (const operation of operations) {
    const page = getApiPageProps(model, String(operation.operationId));
    if (page.kind !== "operation")
      throw new Error("Expected an operation page");
    expect(page.samples.find((sample) => sample.lang === "rust")?.source).toBe(
      `sdk_request("${operation.operationId}");`,
    );
    expect(page.samples.some((sample) => sample.lang === "curl")).toBe(true);
  }
});

it("lists events on their resource pages without publishing webhook routes", () => {
  expect(
    getApiPageSlugs(model).some(({ slug }) => slug.startsWith("webhooks/")),
  ).toBe(false);
  for (const tag of source.tags) {
    const page = getApiPageProps(model, `tags.${tag.name}`);
    const markdown = renderApiPageMarkdown(page);
    const events = tagOverviews[page.href].eventsMarkdown;
    for (const [name, { post }] of Object.entries(source.webhooks)) {
      const expected = post.tags.includes(tag.name);
      expect(events.includes(`\`${name}\``)).toBe(expected);
      if (expected) {
        expect(markdown).toContain(name);
        expect(markdown).toContain(post.description);
      }
    }
  }
});

it("keeps colliding schema names usable without publishing schema pages", () => {
  const page = getApiPageProps(model, "ProcessCheckout");
  expect(page.kind).toBe("operation");
  if (page.kind !== "operation") throw new Error("Expected an operation page");
  expect(page.body.some((field) => field.name === "payment_type")).toBe(true);
  expect(
    getApiPageSlugs(model).some(({ slug }) => slug.startsWith("schemas/")),
  ).toBe(false);
});

it("retains callouts, access requirements, beta status and object links in agent Markdown", () => {
  const markdown = renderApiPageMarkdown(
    getApiPageProps(model, "ProcessCheckout"),
  );
  expect(markdown).toContain("PCI DSS compliance required");
  expect(markdown).not.toContain(":::");
  expect(markdown).toContain("checkouts.write");
  for (const operation of operations) {
    const permissions = operation["x-permissions"];
    if (!Array.isArray(permissions) || permissions.length === 0) continue;
    const page = getApiPageProps(model, String(operation.operationId));
    const markdown = renderApiPageMarkdown(page);
    expect(markdown).toContain("Required permissions");
    for (const permission of permissions) {
      const relation =
        typeof permission === "string" ? permission : permission.relation;
      expect(markdown).toContain(`- \`${relation}\``);
      expect(page.descriptionHtml).toContain(`<code>${relation}</code>`);
      if (typeof permission !== "string") {
        expect(markdown).not.toContain("object_type");
        expect(page.descriptionHtml).not.toContain("object_type");
      }
    }
  }
  const members = renderApiPageMarkdown(getApiPageProps(model, "tags.Members"));
  expect(members).toContain("**Beta.**");
  expect(members).toContain("/api/tags/members/#members-object-member");
});

it("preserves the Sales example as a code block in the long tag description", () => {
  const page = getApiPageProps(model, "tags.Sales");
  const markdown = renderApiPageMarkdown(page);
  const examples = markdownToMdast(markdown)
    .children.filter((node) => node.type === "code")
    .map((node) => node.value);
  const [sale] = tagOverviews["/api/tags/sales/"].coreObjects;
  expect(examples).toContain(JSON.stringify(sale.example.value, null, 2));
});

it("links to inline objects before the operations in each resource group", () => {
  const page = getApiPageProps(model, "tags.Checkouts");
  const sidebar = apiSidebar(
    getApiNav(model, page.coordinate).items,
    tagOverviews,
  );
  for (const [resource, title, href] of [
    [
      "Checkouts",
      "Checkout object",
      "/api/tags/checkouts/#checkouts-object-checkout",
    ],
    [
      "Payouts",
      "Financial Payouts object",
      "/api/tags/payouts/#payouts-object-financial-payouts",
    ],
  ]) {
    const group = sidebar.find((item) => item.label === resource);
    if (group?.type !== "group")
      throw new Error("Missing resource group: " + resource);
    expect(group.children[0]).toMatchObject({
      type: "link",
      label: title,
      href,
    });
  }
});

it("resolves legacy operation and object bookmarks to published pages", () => {
  expect(legacyLinks["checkouts-create"]).toBe("/api/checkouts/create/");
  expect(legacyLinks["checkouts-object-checkout"]).toBe(
    "/api/tags/checkouts/#checkouts-object-checkout",
  );
  const pages = new Set(
    getApiPageSlugs(model).map(({ slug }) => `/api/${slug ? slug + "/" : ""}`),
  );
  for (const href of Object.values(legacyLinks).filter((href) =>
    href.startsWith("/api/"),
  )) {
    expect(
      pages.has(href.split("#")[0]),
      `Missing legacy bookmark target ${href}`,
    ).toBe(true);
  }
});
