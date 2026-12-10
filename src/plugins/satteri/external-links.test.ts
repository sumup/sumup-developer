import { markdownToHtml } from "satteri";
import { expect, it } from "vitest";
import externalLinks from "./external-links";

it("describes a new tab without adding text to the link", () => {
  const { html } = markdownToHtml("[Branding page](https://example.com/)", {
    hastPlugins: [externalLinks],
  });

  expect(html).toContain(
    'aria-describedby="external-link-new-tab-description"',
  );
  expect(html).toContain('target="_blank"');
  expect(html).toContain('rel="noopener"');
  expect(html).toContain(">Branding page</a>");
});
