import { serverSdks } from "./sdks/serverSdks";
import { expect, it } from "vitest";
import { assistants } from "./agentSetup";
import { brandLogo } from "./brandLogos";

it("has a logo for every agent and tool", () => {
  for (const key of [
    ...assistants.map(({ logo }) => logo),
    "agent-skills",
    "mcp",
  ]) {
    expect(brandLogo(key), key).toBeTruthy();
  }
});

it("has a language logo for every SDK guide", () => {
  for (const { key } of serverSdks) {
    expect(brandLogo(key, "sdks"), key).toBeTruthy();
  }
});
