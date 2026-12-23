import { llmsRoute } from "@cloudflare/nimbus-docs/agent-endpoints";
import { withMarkdownHint } from "@lib/llms";

export const prerender = true;
export const { GET } = llmsRoute({
  body: (text) =>
    `${withMarkdownHint(text)}
## Agent setup

- [Start here for agents](https://developer.sumup.com/start.md): Install SumUp skills, connect account tools when needed, and find integration documentation.
- [Client setup guides](https://developer.sumup.com/agent-setup/index.md): Choose your client and follow its setup instructions.
- [Manual setup](https://developer.sumup.com/ai-features/setup/index.md): Install SumUp skills and connect the hosted MCP server using OAuth.
- [Agent Skills discovery](https://developer.sumup.com/.well-known/agent-skills/index.json): Published skills and archive digests.
- [SumUp Docs MCP server card](https://mcp.sumup.com/docs/mcp/server-card): Public docs search, page retrieval, and OpenAPI operation lookup.
- [SumUp MCP server card](https://mcp.sumup.com/mcp/server-card): Account tools over OAuth.

## API contract

- [OpenAPI specification](https://developer.sumup.com/openapi.json): Complete endpoint, request, and response schemas for the SumUp API.
`,
});
