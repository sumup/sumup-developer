import type { ApiOperationRef } from "@cloudflare/nimbus-docs/api";
import type { TagOverviewSource } from "./reference";

export type TagOverview = Omit<TagOverviewSource, "events"> & {
  events: ApiOperationRef[];
};

// The Nimbus index provides webhook links but omits their descriptions.
export function getTagOverview(
  source: TagOverviewSource,
  webhooks: ApiOperationRef[],
): TagOverview {
  return {
    ...source,
    events: source.events.map(({ name, description }) => {
      const webhook = webhooks.find((operation) => operation.path === name);
      if (!webhook) throw new Error(`Missing webhook page: ${name}`);
      return { ...webhook, description };
    }),
  };
}
