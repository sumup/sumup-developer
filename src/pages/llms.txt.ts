import { llmsRoute } from "@cloudflare/nimbus-docs/agent-endpoints";

export const prerender = true;
export const { GET } = llmsRoute({
  body: (text) =>
    `${text}\n## Agent setup\n\n- [Start here for agents](https://developer.sumup.com/start.md): Install SumUp skills, connect account tools when needed, and find integration documentation.\n- [Set up your AI assistant](https://developer.sumup.com/tools/llms/setup/index.md): Install SumUp skills and connect the hosted MCP server using OAuth.\n- [Agent Skills discovery](https://developer.sumup.com/.well-known/agent-skills/index.json): Published skills and archive digests.\n- [MCP server card](https://developer.sumup.com/.well-known/mcp/server-card.json): Hosted MCP endpoint and transport.\n\n## API contract\n\n- [OpenAPI specification](https://developer.sumup.com/openapi.json): Complete endpoint, request, and response schemas for the SumUp API.\n`,
});
