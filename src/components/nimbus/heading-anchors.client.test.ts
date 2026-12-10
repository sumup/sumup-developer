// @vitest-environment jsdom
import { expect, it } from "vitest";
import { initHeadingAnchors } from "./heading-anchors.client";

it("keeps heading text free of permalink decoration across page loads", () => {
  const renderHeading = (id: string, title: string) => {
    document.body.innerHTML = `<article class="docs-content"><h2 id="${id}">${title}</h2></article>`;
    document.dispatchEvent(new Event("astro:page-load"));
    return document.getElementById(id)!;
  };

  initHeadingAnchors();
  try {
    const heading = renderHeading("setup", "SDK <code>setup</code>");
    document.dispatchEvent(new Event("astro:page-load"));

    expect(heading.textContent).toBe("SDK setup");
    const links = heading.querySelectorAll("a");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("#setup");
    expect(links[0].getAttribute("aria-label")).toBe("Copy link to SDK setup");

    document.dispatchEvent(new Event("astro:before-swap"));
    const nextHeading = renderHeading("next-steps", "Next steps");

    expect(nextHeading.textContent).toBe("Next steps");
    expect(nextHeading.querySelector("a")?.getAttribute("href")).toBe(
      "#next-steps",
    );
  } finally {
    document.dispatchEvent(new Event("astro:before-swap"));
    document.body.replaceChildren();
  }
});
