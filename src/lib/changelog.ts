import { getCollection } from "astro:content";

export const changelogPageSize = 20;

export async function getChangelog() {
  const entries = await getCollection("_changelog");
  const tags = [...new Set(entries.flatMap(({ data }) => data.tags))];

  entries.sort(
    (a, b) => b.data.publishedDate.valueOf() - a.data.publishedDate.valueOf(),
  );

  return { entries, tags };
}
