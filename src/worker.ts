import { handle } from "@astrojs/cloudflare/handler";
import { withPreviewIndexingHeaders } from "./utils/previewIndexing";

const markdownType = "text/markdown";

function prefersMarkdown(accept: string | null): boolean {
  if (!accept) return false;

  const weights = new Map<string, number>();
  for (const range of accept.toLowerCase().split(",")) {
    const [type, ...parameters] = range.split(";").map((part) => part.trim());
    const quality = parameters.find((parameter) => /^q\s*=/.test(parameter));
    const value = quality?.split("=")[1].trim();
    if (
      value !== undefined &&
      !/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(value)
    ) {
      continue;
    }
    const weight = value === undefined ? 1 : Number(value);
    weights.set(type, Math.max(weights.get(type) ?? 0, weight));
  }

  const markdown = weights.get(markdownType) ?? 0;
  const html = weights.get("text/html");
  return html === undefined
    ? markdown > 0 &&
        markdown >= (weights.get("text/*") ?? weights.get("*/*") ?? 0)
    : markdown > html;
}

function varyOnAccept(
  response: Response,
  headers = new Headers(response.headers),
) {
  const vary = headers.get("Vary");
  if (
    !vary
      ?.split(",")
      .some((name) => ["*", "accept"].includes(name.trim().toLowerCase()))
  ) {
    headers.append("Vary", "Accept");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(...args: Parameters<typeof handle>): Promise<Response> {
    const [request, env] = args;
    const url = new URL(request.url);
    if (
      !url.pathname.endsWith("/") ||
      !["GET", "HEAD"].includes(request.method)
    ) {
      return handle(...args);
    }

    const page = await env.ASSETS.fetch(request);
    if (page.status === 404) {
      void page.body?.cancel();
      return handle(...args);
    }
    if (
      page.status !== 304 &&
      (page.status !== 200 ||
        !page.headers.get("Content-Type")?.startsWith("text/html"))
    ) {
      return page;
    }

    if (prefersMarkdown(request.headers.get("Accept"))) {
      url.pathname += "index.md";
      const markdown = await env.ASSETS.fetch(new Request(url, request));
      if (markdown.status === 200 || markdown.status === 304) {
        void page.body?.cancel();
        const headers = new Headers(markdown.headers);
        headers.set("Content-Type", `${markdownType}; charset=utf-8`);
        // The negotiated URL is the page itself, so use the page's indexing and discovery headers.
        headers.delete("X-Robots-Tag");
        for (const name of ["Link", "X-Robots-Tag"]) {
          const value = page.headers.get(name);
          if (value) headers.set(name, value);
        }
        return withPreviewIndexingHeaders(
          url.hostname,
          varyOnAccept(markdown, headers),
        );
      }
      void markdown.body?.cancel();
    }

    return withPreviewIndexingHeaders(url.hostname, varyOnAccept(page));
  },
};
