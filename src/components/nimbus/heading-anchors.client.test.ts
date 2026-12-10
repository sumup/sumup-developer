// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { headingComponents } from "./HeadingPermalink";
import { initHeadingAnchors } from "./heading-anchors.client";

it("renders an icon-only permalink beside the heading", () => {
  const html = renderToStaticMarkup(
    createElement(headingComponents.h2, { id: "setup" }, [
      "SDK ",
      createElement("code", { key: "code" }, "setup"),
    ]),
  );
  const fragment = document.createRange().createContextualFragment(html);
  const heading = fragment.querySelector("h2")!;
  const link = heading.nextElementSibling!;

  expect(heading.textContent).toBe("SDK setup");
  expect(link.getAttribute("href")).toBe("#setup");
  expect(link.getAttribute("aria-describedby")).toBe("setup");
  expect(link.textContent).toBe("");
  expect(link.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
});

it("copies the section URL after initial load and client navigation", async () => {
  const clipboard = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText: clipboard } });

  const renderHeading = (id: string, title: string) => {
    document.body.innerHTML =
      renderToStaticMarkup(createElement(headingComponents.h2, { id }, title)) +
      '<div id="heading-anchor-status" role="status"></div>';
    document.dispatchEvent(new Event("astro:page-load"));
    return document.querySelector<HTMLAnchorElement>("a.heading-anchor")!;
  };

  initHeadingAnchors();
  try {
    const link = renderHeading("setup", "SDK setup");
    document.dispatchEvent(new Event("astro:page-load"));
    link.addEventListener("click", (event) => event.preventDefault());
    link.click();
    expect(clipboard).toHaveBeenCalledExactlyOnceWith(link.href);
    await vi.waitFor(() =>
      expect(document.querySelector('[role="status"]')?.textContent).toBe(
        "Link copied to clipboard",
      ),
    );

    document.dispatchEvent(new Event("astro:before-swap"));
    const nextLink = renderHeading("next-steps", "Next steps");
    link.click();
    nextLink.addEventListener("click", (event) => event.preventDefault());
    nextLink.click();
    expect(clipboard).toHaveBeenCalledTimes(2);
    expect(clipboard).toHaveBeenLastCalledWith(nextLink.href);
  } finally {
    document.dispatchEvent(new Event("astro:before-swap"));
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  }
});
