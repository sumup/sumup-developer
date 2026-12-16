import slugify from "@sindresorhus/slugify";
import type { APIRoute } from "astro";
import { archiveTitle, type ChangelogArchive } from "./changelog";

const inlineText = (value: string) =>
  value.replace(/\s+/g, " ").replace(/[\\`*_[\]<>]/g, "\\$&");

export const getArchive: APIRoute<ChangelogArchive> = ({ props }) => {
  const { page, tags } = props;
  const links = [
    "[All updates](/changelog/index.md)",
    ...tags.map(
      (tag) => `[${inlineText(tag)}](/changelog/tags/${slugify(tag)}/index.md)`,
    ),
    "[RSS feed](/changelog/rss.xml)",
  ];
  const entries = page.data.map(
    ({ data, id }) =>
      `- ${data.publishedDate.toISOString().slice(0, 10)} [${inlineText(data.title)}](/changelog/${id}/index.md)`,
  );
  const navigation = [];
  if (page.url.prev) navigation.push(`[Previous page](${page.url.prev})`);
  if (page.url.next) navigation.push(`[Next page](${page.url.next})`);
  const body = [
    `# ${inlineText(archiveTitle(props))}`,
    links.join(" · "),
    entries.join("\n"),
    ...navigation,
  ];
  return new Response(`${body.join("\n\n")}\n`, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
