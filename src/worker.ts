import { handle } from "@astrojs/cloudflare/handler";
import { withPreviewIndexingHeaders } from "./utils/previewIndexing";

const markdownType = "text/markdown";

// Match Nimbus’s server middleware for pages served from static assets.
function prefersMarkdown(accept: string | null): boolean {
  if (!accept) return false;

  let markdown = 0;
  let html = 0;
  for (const range of accept.toLowerCase().split(",")) {
    const [type, ...parameters] = range.split(";").map((part) => part.trim());
    const quality = parameters.find((parameter) => /^q\s*=/.test(parameter));
    const value = quality?.split("=")[1].trim();
    if (
      value !== undefined &&
      !/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(value)
    ) {
      return false;
    }
    const weight = value === undefined ? 1 : Number(value);
    if (type === markdownType) markdown = Math.max(markdown, weight);
    else if (["text/html", "text/*", "*/*"].includes(type)) {
      html = Math.max(html, weight);
    }
  }
  return markdown > html;
}

function markdownNotFound(request: Request) {
  const body =
    "# Page not found\n\nBrowse the [documentation index](/llms.txt).\n";
  return new Response(request.method === "HEAD" ? null : body, {
    status: 404,
    headers: { "Content-Type": `${markdownType}; charset=utf-8` },
  });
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
    const direct = url.pathname.endsWith("/index.md");
    if (
      (!direct && !url.pathname.endsWith("/")) ||
      !["GET", "HEAD"].includes(request.method)
    ) {
      return handle(...args);
    }

    const page = await env.ASSETS.fetch(request);
    if (direct) {
      if (page.status !== 404) return page;
      void page.body?.cancel();
      return withPreviewIndexingHeaders(
        url.hostname,
        markdownNotFound(request),
      );
    }
    const wantsMarkdown = prefersMarkdown(request.headers.get("Accept"));
    if (page.status === 404) {
      void page.body?.cancel();
      const fallback = await handle(...args);
      if (fallback.status !== 404) return fallback;
      if (!wantsMarkdown) return varyOnAccept(fallback);
      void fallback.body?.cancel();
      return withPreviewIndexingHeaders(
        url.hostname,
        varyOnAccept(markdownNotFound(request)),
      );
    }
    if (
      page.status !== 304 &&
      (page.status !== 200 ||
        !page.headers.get("Content-Type")?.startsWith("text/html"))
    ) {
      return page;
    }

    if (wantsMarkdown) {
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
