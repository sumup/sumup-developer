export const resources = {
  skills: {
    title: "Agent Skills",
    summary: "Plan, build, and test payment integrations.",
    details:
      "Skills give your assistant instructions for tasks such as choosing a checkout flow or debugging a payment. They work without a SumUp account and don't grant access to merchant data.",
    link: "Explore SumUp skills",
    href: "/ai-features/agent-skills/",
  },
  docs: {
    title: "Public documentation",
    summary: "Search guides and look up API operations without signing in.",
    details:
      "The sumup-docs server can find a guide, read it as Markdown, and retrieve an API operation's request and response schemas. It can't run that operation.",
    link: "Explore public documentation tools",
    href: "/ai-features/mcp-server/#public-documentation-tools",
  },
  account: {
    title: "SumUp account tools",
    summary: "Read merchant data and call APIs after signing in.",
    details:
      "The SumUp MCP server uses your account permissions and OAuth scopes. Ask it to look up a checkout or search documentation. Review requests that change data or move money before approving them.",
    link: "Check MCP tools and permissions",
    href: "/ai-features/mcp-server/#tools",
  },
  cli: {
    title: "SumUp CLI",
    summary: "Run API commands from a terminal with a separate installation.",
    details:
      "Install the CLI and configure a secret API key locally. Your assistant can help draft commands without seeing your key. Use a sandbox merchant account to test payment flows.",
    link: "Set up the SumUp CLI",
    href: "/tools/cli/",
  },
  markdown: {
    title: "Documentation for agents",
    summary: "Share a guide as plain text without setting up a server.",
    details:
      "Append index.md to a guide URL that ends in a slash. The Markdown includes every tab. If your assistant can't open URLs, paste the relevant section into your conversation.",
    link: "Browse the documentation index",
    href: "/llms.txt",
  },
};

const access = {
  plugin: [resources.skills, resources.docs, resources.account],
  account: [resources.account],
  docs: [resources.docs],
  skills: [resources.skills],
  docsAndSkills: [resources.docs, resources.skills],
};

export type AccessMode = keyof typeof access;

export function platformAccess(mode: AccessMode, terminal: boolean) {
  const items = [...access[mode]];
  if (terminal) items.push(resources.cli);
  items.push(resources.markdown);
  return items;
}
