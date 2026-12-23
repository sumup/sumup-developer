export const agentSetupPrompt =
  "Read https://developer.sumup.com/start.md and help me set up SumUp for my AI assistant.";

export const workflows = ["Terminal", "IDE", "Desktop", "Cloud"] as const;

export const assistants = [
  {
    name: "Codex",
    workflows: ["Terminal", "Desktop", "IDE"],
    description: "Add the SumUp marketplace and install the plugin in Codex.",
    slug: "codex",
    logo: "codex",
  },
  {
    name: "Claude Code",
    workflows: ["Terminal"],
    description: "Install the plugin from your shell or a Claude Code session.",
    slug: "claude-code",
    logo: "claude",
  },
  {
    name: "Cursor",
    workflows: ["IDE"],
    description: "Import SumUp into your personal or team marketplace.",
    slug: "cursor",
    logo: "cursor",
  },
  {
    name: "GitHub Copilot CLI",
    workflows: ["Terminal"],
    description:
      "Add the SumUp marketplace and verify the plugin in Copilot CLI.",
    slug: "github-copilot-cli",
    logo: "github",
  },
  {
    name: "Gemini CLI",
    workflows: ["Terminal"],
    description: "Install the SumUp extension or connect directly over MCP.",
    slug: "gemini-cli",
    logo: "geminicli",
  },
  {
    name: "Grok Build",
    workflows: ["Terminal", "Desktop"],
    description: "Add SumUp in the Agents Window or the terminal.",
    slug: "grok-build",
    logo: "grok",
  },
  {
    name: "Google Antigravity",
    workflows: ["Terminal", "IDE", "Desktop"],
    description: "Install the plugin for the Antigravity app, CLI, or IDE.",
    slug: "antigravity",
    logo: "antigravity",
  },
  {
    name: "Kiro",
    workflows: ["IDE"],
    description: "Import SumUp from GitHub as a custom power.",
    slug: "kiro",
    logo: "kiro",
  },
  {
    name: "VS Code",
    workflows: ["IDE"],
    description:
      "Install the plugin in Copilot or configure MCP for your workspace.",
    slug: "vs-code",
    logo: "visual-studio-code",
  },
  {
    name: "Claude Desktop",
    workflows: ["Desktop"],
    description: "Add SumUp as a custom connector for your merchant account.",
    slug: "claude-desktop",
    logo: "claude",
  },
  {
    name: "OpenCode",
    slug: "opencode",
    logo: "opencode",
    workflows: ["Terminal"],
    description:
      "Connect to SumUp docs from a project or install standalone skills.",
  },
  {
    name: "Pi",
    slug: "pi",
    logo: "pi",
    workflows: ["Terminal"],
    description: "Load SumUp skills from your project or user directory.",
  },
  {
    name: "Mistral Vibe",
    slug: "vibe",
    logo: "vibe",
    workflows: ["Terminal"],
    description: "Add the public docs server to Vibe Code CLI.",
  },
  {
    name: "Devin",
    slug: "devin",
    logo: "devin",
    workflows: ["Cloud"],
    description: "Make SumUp documentation available to your cloud sessions.",
  },
  {
    name: "Command Code",
    slug: "command-code",
    logo: "command-code",
    workflows: ["Terminal"],
    description: "Register the SumUp docs server from the command line.",
  },
  {
    name: "Bionic",
    slug: "bionic",
    logo: "bionic",
    workflows: ["Desktop"],
    description: "Install the SumUp integration skill in LM Studio Bionic.",
  },
  {
    name: "Droid",
    slug: "droid",
    logo: "factory",
    workflows: ["Terminal"],
    description: "Connect Factory Droid to SumUp documentation over HTTP.",
  },
  {
    name: "Zed",
    slug: "zed",
    logo: "zed",
    workflows: ["IDE"],
    description: "Add SumUp documentation to the Zed Agent Panel.",
  },
] satisfies {
  name: string;
  slug: string;
  logo: string;
  workflows: (typeof workflows)[number][];
  description: string;
}[];
