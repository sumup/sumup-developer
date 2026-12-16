import slugify from "@sindresorhus/slugify";
import type { GetStaticPathsOptions, Page } from "astro";
import { type CollectionEntry, getCollection } from "astro:content";

export interface ChangelogArchive {
  page: Page<CollectionEntry<"changelog">>;
  tags: string[];
  tag?: string;
}

export function archiveTitle({ tags, tag }: ChangelogArchive) {
  const name = tags.find((value) => slugify(value) === tag);
  return name ? `${name} Changelog` : "Changelog";
}

const changelogPageSize = 20;

async function getChangelog() {
  const entries = await getCollection("changelog");
  const tags = [...new Set(entries.flatMap(({ data }) => data.tags))];

  entries.sort(
    (a, b) => b.data.publishedDate.valueOf() - a.data.publishedDate.valueOf(),
  );

  return { entries, tags };
}

export async function getChangelogArchivePaths({
  paginate,
}: GetStaticPathsOptions) {
  const { entries, tags } = await getChangelog();
  return paginate(entries, { pageSize: changelogPageSize, props: { tags } });
}

export async function getChangelogTagPaths({
  paginate,
}: GetStaticPathsOptions) {
  const { entries, tags } = await getChangelog();
  const tagSlugs = new Set(tags.map((tag) => slugify(tag)));
  return [...tagSlugs].flatMap((tag) =>
    paginate(
      entries.filter(({ data }) =>
        data.tags.some((entryTag) => slugify(entryTag) === tag),
      ),
      { pageSize: changelogPageSize, params: { tag }, props: { tags, tag } },
    ),
  );
}
