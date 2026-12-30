import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { loadRenderers } from "astro:container";
import { getContainerRenderer } from "@astrojs/react/container-renderer";
import {
  buildApiModel,
  getApiPageProps,
  type ApiModel,
  type JsonValue,
} from "@cloudflare/nimbus-docs/api";
import { JSDOM } from "jsdom";
import { beforeAll, expect, it } from "vitest";
import { apiReference } from "../../lib/api/reference";
import TagOverview from "./TagOverview.astro";

let model: ApiModel;
let container: Awaited<ReturnType<typeof AstroContainer.create>>;
beforeAll(async () => {
  model = await buildApiModel({
    collection: "api",
    spec: apiReference.spec as unknown as Record<string, JsonValue>,
    schemaPages: false,
    routes: {
      convention: "resource-action-v2",
      operations: apiReference.operations,
    },
  });
  const renderers = await loadRenderers([getContainerRenderer()]);
  container = await AstroContainer.create({ renderers });
});

async function renderTag(name: string) {
  const page = getApiPageProps(model, `tags.${name}`);
  if (page.kind !== "section") throw new Error("Expected a tag page");
  const overview = apiReference.tagOverviews[page.href];
  const html = await container.renderToString(TagOverview, {
    props: { page, overview },
  });
  return { dom: new JSDOM(html), page, overview };
}

it("shows endpoint links and inline events in separate tabs", async () => {
  const { dom, page } = await renderTag("Checkouts");
  const doc = dom.window.document;
  const endpoints = doc.querySelector('[data-nb-tab-label="Endpoints"]')!;
  expect(endpoints.querySelectorAll("[data-api-endpoint]")).toHaveLength(
    page.operations.length,
  );
  expect(doc.querySelector("[data-api-endpoint-filter]")).toBeNull();
  expect(endpoints.querySelector(".description")).toBeNull();
  for (const operation of page.operations) {
    expect(
      endpoints.querySelector(`a[href="${operation.href}"]`)?.textContent,
    ).toContain(operation.label);
  }
  const events = doc.querySelector('[data-nb-tab-label="Events"]')!;
  const names = [...events.querySelectorAll("li code")].map(
    (node) => node.textContent,
  );
  expect(names).toContain("checkouts.paid");
  expect(names).not.toContain("sales.completed");
  expect(
    events.querySelector("a, [data-api-endpoint], [data-http-method]"),
  ).toBeNull();
  dom.window.close();
});

it("shows an empty state for resources without events", async () => {
  const { dom } = await renderTag("Customers");
  expect(
    dom.window.document.querySelector('[data-nb-tab-label="Events"]')
      ?.textContent,
  ).toContain("No events for this resource.");
  dom.window.close();
});

it("renders every core object beneath the overview with prepared fields", async () => {
  const { dom, overview } = await renderTag("Sales");
  const doc = dom.window.document;
  expect(overview.coreObjects.map((object) => object.href)).toContain(
    "/api/tags/sales/#sales-object-sale",
  );
  const objects = doc.querySelectorAll("[data-api-core-object]");
  expect(objects).toHaveLength(overview.coreObjects.length);
  for (const [index, schema] of overview.coreObjects.entries()) {
    const object = objects[index];
    expect(object.querySelector("h2 a")?.getAttribute("href")).toBe(
      schema.href,
    );
    expect(object.querySelector(".lr-grid")?.children).toHaveLength(2);
    for (const field of schema.fields) {
      expect(object.querySelector(`[id="${field.anchor}"]`)).not.toBeNull();
    }
    const columns = object.querySelector(".lr-grid")!.children;
    expect(columns[0].querySelector("[data-api-fields]")).not.toBeNull();
    expect(columns[1].querySelector("[data-api-fields]")).toBeNull();
    expect(columns[1].querySelector(".example-title")?.textContent).toBe(
      `${schema.title} example`,
    );
    expect(columns[1].querySelector("[data-api-response-panel]")).toBeNull();
    const json = columns[1].querySelector("pre code")?.textContent;
    expect(JSON.parse(json!)).toEqual(schema.example.value);
    expect(object.id).toBe(schema.href.split("#")[1]);
    expect(object.querySelector('a[href^="/api/schemas/"]')).toBeNull();
  }
  const ids = [...doc.querySelectorAll("[id]")].map((node) => node.id);
  expect(new Set(ids).size).toBe(ids.length);
  dom.window.close();
});

it("omits core object sections when none are declared", async () => {
  const { dom } = await renderTag("Transactions");
  expect(
    dom.window.document.querySelector("[data-api-core-object]"),
  ).toBeNull();
  dom.window.close();
});
