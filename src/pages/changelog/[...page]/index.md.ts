import { getChangelogArchivePaths } from "@lib/changelog";
import { getArchive } from "@lib/changelogMarkdown";

export const prerender = true;
export const getStaticPaths = getChangelogArchivePaths;
export const GET = getArchive;
