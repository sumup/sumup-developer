import {
  apiCollection,
  docsCollection,
  partialsCollection,
} from "@cloudflare/nimbus-docs/content";
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const changelog = defineCollection({
  loader: glob({
    pattern: "**/*.mdx",
    base: "./src/content/changelog",
  }),
  schema: z.object({
    title: z.string(),
    tags: z.array(z.string()),
    publishedDate: z.date(),
  }),
});

export const collections = {
  api: defineCollection(apiCollection()),
  partials: defineCollection(partialsCollection()),
  docs: defineCollection(
    docsCollection({
      schemaFields: {
        icon: z.string().optional(),
        id: z.string().optional(),
        nimbusDisableRules: z.array(z.string()).optional(),
        links: z
          .array(
            z.object({
              title: z.string(),
              href: z.string(),
            }),
          )
          .optional(),
      },
    }),
  ),
  // This collection is rendered by custom portal routes.
  _changelog: changelog,
};
