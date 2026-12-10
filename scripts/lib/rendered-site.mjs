import { readFile } from "node:fs/promises";
import { join, relative, resolve as resolvePath, sep } from "node:path";
import { JSDOM } from "jsdom";
import { listFiles } from "./files.mjs";

export const builtAssetsDirectory =
  ".cloudflare/output/v1/workers/default/assets";
export const siteOrigin = "https://developer.sumup.com";

function proseSignature(element) {
  if (!element) return undefined;
  return {
    text: element.textContent.replace(/\s+/g, " ").trim(),
    structure: Array.from(
      element.querySelectorAll(
        "p, ul, ol, li, blockquote, pre, code, strong, em, table, h1, h2, h3, h4, h5, h6",
      ),
      (node) => node.tagName,
    ),
    links: Array.from(element.querySelectorAll("a[href]"), (link) =>
      link.getAttribute("href"),
    ),
  };
}

export async function renderedSite(directory = builtAssetsDirectory) {
  const outputRoot = resolvePath(directory);
  const files = await listFiles(outputRoot);
  const outputPath = (file) => relative(outputRoot, file).split(sep).join("/");
  const generated = new Set(files.map(outputPath));
  // Nimbus's documentation MCP card is served by the Worker, not an asset.
  const dynamicRoutes = new Set(["/mcp", "/mcp/server-card"]);
  const redirectLines = (await readFile(join(outputRoot, "_redirects"), "utf8"))
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trim().startsWith("#"));
  const redirects = redirectLines.map((line) => {
    const [from, to, status = "302"] = line.trim().split(/\s+/);
    const pattern = from
      .split("*")
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("(.*)");
    return { from: new RegExp(`^${pattern}$`), to, status: Number(status) };
  });
  function resolve(url) {
    const seen = new Set();
    while (url.origin === siteOrigin) {
      if (seen.has(url.href)) return undefined;
      seen.add(url.href);
      const redirect = redirects.find(
        (rule) =>
          rule.status >= 300 &&
          rule.status < 400 &&
          rule.from.test(url.pathname),
      );
      if (redirect) {
        const match = url.pathname.match(redirect.from);
        const destination = new URL(
          redirect.to.replace(":splat", match[1] ?? ""),
          url,
        );
        if (!destination.hash) destination.hash = url.hash;
        url = destination;
        continue;
      }
      const path = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      const candidates = path
        ? [path, `${path.replace(/\/$/, "")}/index.html`, `${path}.html`]
        : ["index.html"];
      const file = candidates.find((candidate) => generated.has(candidate));
      if (!file && dynamicRoutes.has(url.pathname)) return { url };
      return file ? { file: join(outputRoot, file), url } : undefined;
    }
    return { url }; // An explicitly configured external redirect is a valid local link.
  }
  const cache = new Map();
  async function page(file) {
    if (cache.has(file)) return cache.get(file);
    const dom = new JSDOM(await readFile(file, "utf8"));
    const document = dom.window.document;
    const ids = new Set();
    const duplicateIds = new Set();
    for (const { id } of document.querySelectorAll("[id]")) {
      if (!id) continue;
      if (ids.has(id)) duplicateIds.add(id);
      ids.add(id);
    }
    for (const anchor of document.querySelectorAll("a[name]:not([id])")) {
      ids.add(anchor.getAttribute("name"));
    }
    const result = {
      ids,
      duplicateIds,
      apiDescription: proseSignature(
        document.querySelector(".api-docs > .docs-content"),
      ),
      apiIndexDescriptions: Array.from(
        document.querySelectorAll(".index-section"),
        (section) => ({
          href: section
            .querySelector(":scope > h2 > a, :scope > h3 > a")
            ?.getAttribute("href"),
          prose: proseSignature(section.querySelector(":scope > .description")),
        }),
      ),
      codeBlocks: Array.from(
        document.querySelectorAll("main pre code"),
        (code) => code.textContent,
      ),
      links: Array.from(document.querySelectorAll("a[href]"), (anchor) =>
        anchor.getAttribute("href"),
      ),
      images: Array.from(document.querySelectorAll("img"), (image) => ({
        src: image.getAttribute("src"),
        alt: image.getAttribute("alt"),
      })),
      rawAdmonitions: Array.from(document.querySelectorAll("main p"))
        .map((node) => node.textContent)
        .filter((text) =>
          /^\s*:::(?:note|tip|caution|warning|danger|info|important)\b/.test(
            text,
          ),
        ),
      markdownUrl: document
        .querySelector('link[rel="alternate"][type="text/markdown"]')
        ?.getAttribute("href"),
      llmsUrl: document
        .querySelector('link[rel="alternate"][title="LLM index"]')
        ?.getAttribute("href"),
      canonical: document
        .querySelector('link[rel="canonical"]')
        ?.getAttribute("href"),
      noindex: document
        .querySelector('meta[name="robots"]')
        ?.getAttribute("content")
        ?.includes("noindex"),
      modified: document
        .querySelector('meta[property="article:modified_time"]')
        ?.getAttribute("content"),
    };
    dom.window.close();
    cache.set(file, result);
    return result;
  }
  const urlForFile = (file) =>
    new URL(`/${outputPath(file).replace(/index\.html$/, "")}`, siteOrigin);
  return {
    outputRoot,
    redirectLines,
    files,
    htmlFiles: files.filter((file) => file.endsWith(".html")),
    outputPath,
    resolve,
    page,
    urlForFile,
  };
}
