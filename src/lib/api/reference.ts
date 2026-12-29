import slugify from "@sindresorhus/slugify";
import source from "../../../openapi31.json";
import { getSdkCodeSamples } from "./codeSamples";
import operationPaths from "./operationPaths.json";
import {
  prepareCoreObjects,
  coreObjectMarkdown,
  type CoreObject,
} from "./coreObjects";
import type { ApiCodeSampleView, JsonValue } from "@cloudflare/nimbus-docs/api";

type Operation = {
  operationId: string;
  tags: string[];
  description?: string;
  "x-codegen": { method_name: string };
  "x-scopes"?: string[];
  "x-permissions"?: (string | { relation: string })[];
  "x-deprecation-notice"?: string;
  "x-codeSamples"?: { lang: string; label: string; source: string }[];
};

const methods = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
  "trace",
]);

// Upstream OpenAPI still links to the previous guide paths.
const guideLinks = (text: string) =>
  text
    .replaceAll(
      "https://developer.sumup.com/tools/models/merchant",
      "https://developer.sumup.com/resources/glossary/merchant/",
    )
    .replace(
      /https:\/\/developer\.sumup\.com\/tools\/(authorization|glossary|sales-api-guide)\b/g,
      "https://developer.sumup.com/resources/$1",
    );

export type TagOverviewSource = {
  description: string;
  coreObjects: CoreObject[];
  events: { name: string; description: string }[];
};

// API descriptions use CommonMark rather than the MDX guide pipeline.
export const apiDescription = (source: string) =>
  guideLinks(source).replace(
    /^:::(note|tip|caution|danger|info|warning)(?:\[([^\]\n]*)\])?\r?\n([\s\S]*?)^:::[ \t]*$/gm,
    (_, kind: string, title: string | undefined, body: string) =>
      [
        `> **${title || kind}**`,
        ">",
        ...body
          .trimEnd()
          .split("\n")
          .map((line) => `> ${line}`),
      ].join("\n"),
  );

/** Enrich a copy for Nimbus; synchronized contracts and samples stay untouched. */
export async function createApiReference() {
  const spec = structuredClone(source);
  const operations: Record<string, string> = {};
  const tagOverviews: Record<string, TagOverviewSource> = {};
  const coreNames: Record<string, string[]> = {};
  const coreTargets: Record<string, { href: string; title: string }> = {};
  const legacyLinks: Record<string, string> = {
    introduction: "/api/",
    sdks: "/tools/sdks/",
    "sdks-heading": "/tools/sdks/",
    authentication: "/resources/authorization/",
    "authentication-heading": "/resources/authorization/",
    errors: "/resources/errors/",
    "errors-heading": "/resources/errors/",
  };
  const establishedPaths: Record<string, string> = operationPaths;
  const operationIds = new Set(
    Object.values(spec.paths).flatMap((path) =>
      Object.entries(path).flatMap(([method, value]) =>
        methods.has(method) ? [(value as Operation).operationId] : [],
      ),
    ),
  );
  // Nimbus shares the operation/schema coordinate namespace, even with schema
  // pages disabled. Alias colliding schemas in this private projection only.
  const schemas = spec.components.schemas as Record<string, { title?: string }>;
  const aliases = new Map<string, string>();
  for (const name of Object.keys(schemas)) {
    if (!operationIds.has(name)) continue;
    let alias = `${name}Schema`;
    while (alias in schemas || operationIds.has(alias)) alias += "Schema";
    schemas[alias] = schemas[name];
    delete schemas[name];
    aliases.set(
      `#/components/schemas/${name}`,
      `#/components/schemas/${alias}`,
    );
  }
  const rewriteReferences = (value: unknown): unknown => {
    if (typeof value === "string")
      return aliases.get(value) ?? guideLinks(value);
    if (Array.isArray(value)) return value.map(rewriteReferences);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [
          key,
          key === "description" && typeof child === "string"
            ? apiDescription(child)
            : rewriteReferences(child),
        ]),
      );
    }
    return value;
  };

  for (const path of Object.values(spec.paths)) {
    for (const [method, value] of Object.entries(path)) {
      if (!methods.has(method)) continue;
      const operation = value as Operation;
      operations[operation.operationId] =
        establishedPaths[operation.operationId] ??
        `${slugify(operation.tags[0])}/${slugify(operation["x-codegen"]?.method_name ?? operation.operationId)}`;
      const legacyAnchor = operations[operation.operationId].replace("/", "-");
      legacyLinks[legacyAnchor] = `/api/${operations[operation.operationId]}/`;
      legacyLinks[`${legacyAnchor}-heading`] = legacyLinks[legacyAnchor];
      operation["x-codeSamples"] = getSdkCodeSamples(operation.operationId).map(
        ({ lang, label, source }) => ({ lang, label, source }),
      );

      // Nimbus's agent Markdown does not render vendor extensions. Include
      // access requirements in the derived description so agents see them too.
      const notes = [operation.description ?? ""];
      if ("x-beta" in operation && operation["x-beta"]) notes.push("**Beta.**");
      if (operation["x-deprecation-notice"]) {
        notes.push(
          `**Deprecation notice:** ${operation["x-deprecation-notice"]}`,
        );
      }
      if (operation["x-scopes"]?.length) {
        notes.push(
          `**OAuth scopes:** Requires one of: ${operation["x-scopes"].map((scope) => `\`${scope}\``).join(", ")}.`,
        );
      }
      if (operation["x-permissions"]?.length) {
        notes.push(
          `**Required permissions:**\n\n${operation["x-permissions"].map((permission) => `- \`${typeof permission === "string" ? permission : permission.relation}\``).join("\n")}`,
        );
      }
      operation.description = notes.join("\n\n");
    }
  }
  for (const tag of spec.tags) {
    const tagSlug = slugify(tag.name);
    legacyLinks[tagSlug] = `/api/tags/${tagSlug}/`;
    const notes = [tag.description];
    if ("x-beta" in tag && tag["x-beta"]) notes.push("**Beta.**");
    const description = apiDescription(notes.filter(Boolean).join("\n\n"));
    const coreObjects: string[] = [];
    if ("x-core-objects" in tag) {
      const objects = tag["x-core-objects"] as { $ref: string }[];
      notes.push(
        `**Objects:**\n\n${objects
          .map((object) => {
            const name = (aliases.get(object.$ref) ?? object.$ref)
              .split("/")
              .pop()!;
            const originalName = object.$ref.split("/").pop()!;
            coreObjects.push(name);
            const anchor = `${tagSlug}-object-${slugify(originalName)}`;
            const href = `/api/tags/${tagSlug}/#${anchor}`;
            const title = schemas[name]?.title ?? originalName;
            coreTargets[name] = { href, title };
            legacyLinks[anchor] = href;
            return `- [${title}](${href})`;
          })
          .join("\n")}`,
      );
    }
    const events = Object.entries(spec.webhooks).flatMap(([name, path]) =>
      Object.entries(path).flatMap(([method, value]) => {
        const operation = value as Pick<Operation, "tags" | "description">;
        return methods.has(method) && operation.tags.includes(tag.name)
          ? [{ name, description: operation.description ?? "" }]
          : [];
      }),
    );
    tagOverviews[`/api/tags/${tagSlug}/`] = {
      description,
      coreObjects: [],
      events,
    };
    coreNames[`/api/tags/${tagSlug}/`] = coreObjects;
    if (events.length) {
      notes.push(
        `**Events:**\n\n${events
          .map(
            (event) =>
              `- [\`${event.name}\`](/api/webhooks/${event.name}/)\n\n${event.description
                .split("\n")
                .map((line) => `  ${line}`)
                .join("\n")}`,
          )
          .join("\n\n")}`,
      );
    }
    tag.description = notes.filter(Boolean).join("\n\n");
  }
  spec.info.description = `${spec.info.description.replaceAll("https://developer.sumup.com/api/authentication", "/resources/authorization/")}\n\n**Getting started:** [Authorization](/resources/authorization/), [SDKs](/tools/sdks/), [CLI](/tools/cli/), and [API errors](/resources/errors/).\n\n[Download the OpenAPI specification](/openapi.json).`;
  const preparedSpec = rewriteReferences(spec) as typeof spec;
  // Nimbus ignores x-codeSamples on webhooks. HTML uses the SDK selector,
  // while Markdown includes the same handlers with the first payload example.
  const webhookSamples: Record<string, ApiCodeSampleView[]> = {};
  for (const [eventType, { post }] of Object.entries(preparedSpec.webhooks)) {
    const samples = getSdkCodeSamples(post.operationId, { eventType });
    webhookSamples[eventType] = samples;
    const { examples } = post.requestBody.content["application/json"];
    const payload: { description?: string; value: unknown } | undefined =
      Object.values(examples)[0];
    if (!payload || !samples.length) continue;
    payload.description = [
      payload.description,
      // As with core objects, indentation preserves blank lines inside code.
      ...samples.map(
        ({ label, source }) =>
          `**Event handler (${label})**\n\n${source.trimEnd().replace(/^/gm, "    ")}`,
      ),
      "**Event payload**",
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  const objects = await prepareCoreObjects(
    preparedSpec as unknown as Record<string, JsonValue>,
    coreTargets,
  );
  for (const tag of preparedSpec.tags) {
    const href = `/api/tags/${slugify(tag.name)}/`;
    const coreObjects = coreNames[href].map((name) => objects[name]);
    tagOverviews[href].coreObjects = coreObjects;
    if (coreObjects.length)
      tag.description += `\n\n${coreObjects.map(coreObjectMarkdown).join("\n\n")}`;
  }
  return {
    spec: preparedSpec,
    operations,
    tagOverviews,
    webhookSamples,
    legacyLinks,
  };
}

// Share the projection across API pages instead of rebuilding it for each one.
export const apiReference = await createApiReference();
