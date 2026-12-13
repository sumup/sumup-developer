import { llmsSectionRoute } from "@cloudflare/nimbus-docs/agent-endpoints";
import { withMarkdownHint } from "@lib/llms";

export const prerender = true;
export const { GET, getStaticPaths } = llmsSectionRoute({
  body: withMarkdownHint,
});
