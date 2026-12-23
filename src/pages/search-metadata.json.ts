import {
  entryRouteKey,
  getVisibleEntries,
  isDiscoverable,
} from "@cloudflare/nimbus-docs/runtime";
import { toString } from "mdast-util-to-string";
import { mdxToMdast } from "satteri";

export const prerender = true;

function firstParagraph(body: string) {
  const { children } = mdxToMdast(body);
  // Some release notes contain only headings and bullet lists.
  const paragraph =
    children.find((node) => node.type === "paragraph") ??
    children.find((node) => node.type === "list")?.children[0]?.children[0];
  return toString(paragraph).replace(/\s+/g, " ").trim();
}

export async function GET() {
  const entries = await getVisibleEntries(["docs", "changelog"]);
  const pages = entries.filter(isDiscoverable).map((entry) => {
    const prefix = entry.collection === "docs" ? "" : "/changelog";
    const slug = entryRouteKey(entry.id);
    const path = slug ? `${prefix}/${slug}/` : `${prefix}/`;
    const description =
      entry.collection === "docs" && entry.data.description?.trim();
    return [
      path,
      {
        title: entry.data.title,
        description: description || firstParagraph(entry.body ?? ""),
      },
    ];
  });
  return Response.json(Object.fromEntries(pages));
}
