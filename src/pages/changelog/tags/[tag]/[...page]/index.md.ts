import { getChangelogTagPaths } from "@lib/changelog";
import { getArchive } from "@lib/changelogMarkdown";

export const prerender = true;
export const getStaticPaths = getChangelogTagPaths;
export const GET = getArchive;
