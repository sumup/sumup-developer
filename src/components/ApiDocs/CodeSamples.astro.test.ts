import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { loadRenderers } from "astro:container";
import { getContainerRenderer } from "@astrojs/react/container-renderer";
import { JSDOM } from "jsdom";
import { beforeAll, expect, it } from "vitest";
import CodeSamples from "./CodeSamples.astro";

let html: string;
beforeAll(async () => {
  const renderers = await loadRenderers([getContainerRenderer()]);
  const container = await AstroContainer.create({ renderers });
  html = await container.renderToString(CodeSamples, {
    props: {
      method: "POST",
      title: "Create a checkout",
      coordinate: "CreateCheckout",
      samples: [
        { id: "python", lang: "python", label: "Python SDK" },
        { id: "python-2", lang: "python", label: "Python HTTP" },
        { id: "curl", lang: "bash", label: "cURL" },
      ].map((sample) => ({
        ...sample,
        source: sample.label,
        highlightedHtml: `<pre class="astro-code min-light min-dark"><code>stale request highlighting</code></pre>`,
      })),
      responses: ["200", "400"].map((status) => ({
        status,
        coordinate: `CreateCheckout.response.${status}`,
        anchor: `response-${status}`,
        fields: [],
        example: {
          mediaType: "application/json",
          value: { status },
          highlightedHtml: `<pre class="astro-code min-light min-dark"><code>stale response highlighting</code></pre>`,
        },
      })),
    },
  });
});

it("shows only the default request and response with stable controls before JavaScript", () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  expect(doc.querySelectorAll("[data-api-sample]:not([hidden])")).toHaveLength(
    1,
  );
  expect(
    doc
      .querySelector("[data-api-sample]:not([hidden])")
      ?.getAttribute("data-api-sample"),
  ).toBe("curl");
  expect(
    doc.querySelectorAll("[data-api-response-panel]:not([hidden])"),
  ).toHaveLength(1);
  expect(doc.querySelector<HTMLSelectElement>("select")!.disabled).toBe(true);
  expect(
    doc.querySelectorAll("[data-api-response-trigger]:disabled"),
  ).toHaveLength(2);
  expect(doc.querySelector(".sample-label, header [hidden]")).toBeNull();
  for (const header of doc.querySelectorAll(".sample-header")) {
    expect(
      header.querySelectorAll(".sample-controls > [data-sample-copy]"),
    ).toHaveLength(1);
  }
  expect(doc.querySelectorAll(".sample-body:not([data-cg-row])")).toHaveLength(
    0,
  );
  expect(
    doc.querySelector("[data-http-method]")?.getAttribute("data-http-method"),
  ).toBe("POST");
  dom.window.close();
});

it("uses the portal themes for every request and response instead of cached highlighting", () => {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const blocks = [...doc.querySelectorAll("pre.astro-code")];
  expect(blocks).toHaveLength(5);
  for (const block of blocks) {
    expect(block.classList.contains("github-light")).toBe(true);
    expect(block.classList.contains("github-dark")).toBe(true);
    expect(block.className).not.toContain("min-");
  }
  expect(doc.querySelector('[data-api-sample="curl"] code')!.textContent).toBe(
    "cURL",
  );
  expect(doc.querySelector(".response-body code")!.textContent).toBe(
    JSON.stringify({ status: "200" }, null, 2),
  );
  expect(doc.body.textContent).not.toContain("stale");
  dom.window.close();
});

it("renders named homepage examples without HTTP badges or orphaned response tabs", async () => {
  const renderers = await loadRenderers([getContainerRenderer()]);
  const container = await AstroContainer.create({ renderers });
  const html = await container.renderToString(CodeSamples, {
    props: {
      title: "Create a hosted checkout",
      responseTitle: "Created checkout",
      showResponseStatus: false,
      coordinate: "homepage.hosted-checkout",
      headingLevel: 4,
      compact: true,
      samples: [
        {
          id: "typescript",
          lang: "typescript",
          label: "JavaScript",
          source: "createCheckout()",
          highlightedHtml: "<pre><code>createCheckout()</code></pre>",
        },
      ],
      responses: [
        {
          status: "201",
          coordinate: "homepage.response.201",
          anchor: "response-201",
          fields: [],
          example: {
            mediaType: "application/json",
            value: { id: "test-checkout" },
            highlightedHtml: '<pre><code>{"id":"test-checkout"}</code></pre>',
          },
        },
      ],
    },
  });
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  expect(
    [...doc.querySelectorAll("h4")].map((heading) => heading.textContent),
  ).toEqual(["Create a hosted checkout", "Created checkout"]);
  expect(
    doc.querySelector(
      "[data-http-method], [data-api-response-trigger], [data-api-response-samples]",
    ),
  ).toBeNull();
  const response = doc.querySelector<HTMLElement>("[data-api-response-panel]")!;
  expect(response.hidden).toBe(false);
  expect(response.getAttribute("role")).toBeNull();
  expect(response.getAttribute("aria-labelledby")).toBeNull();
  expect(response.textContent).toContain("test-checkout");
  dom.window.close();
});

it.each([
  { query: "?lang=python-2", saved: "bash", expected: "python-2" },
  { query: "?lang=PYTHON", saved: "bash", expected: "python" },
  { query: "?lang=missing", saved: "python", expected: "python" },
  { query: "", saved: "python", expected: "python" },
  { query: "?other=keep#field", saved: "python", expected: "python" },
  { query: "", saved: "missing", expected: "curl" },
  { query: "", saved: "", expected: "curl", blocked: true },
])(
  "restores $expected before deferred scripts for $query and saved $saved",
  ({ query, saved, expected, blocked }) => {
    const dom = new JSDOM(html, {
      url: `https://developer.sumup.com/api/checkouts/create/${query}`,
      runScripts: "dangerously",
      beforeParse(window) {
        if (blocked) {
          Object.defineProperty(window, "localStorage", {
            get() {
              throw new Error("Storage blocked");
            },
          });
        } else window.localStorage.setItem("nb-api-code-rail__lang", saved);
      },
    });
    const doc = dom.window.document;
    if (query === "?other=keep#field") {
      expect(dom.window.location.search).toBe("?other=keep&lang=python");
      expect(dom.window.location.hash).toBe("#field");
    }
    expect(doc.querySelector("[data-nb-choice-restored]")).not.toBeNull();
    expect(
      doc.querySelectorAll("[data-api-sample]:not([hidden])"),
    ).toHaveLength(1);
    expect(
      doc
        .querySelector("[data-api-sample]:not([hidden])")
        ?.getAttribute("data-api-sample"),
    ).toBe(expected);
    expect(doc.querySelector<HTMLSelectElement>("select")!.value).toBe(
      expected,
    );
    dom.window.close();
  },
);
