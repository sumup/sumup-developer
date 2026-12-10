import { mount } from "@cloudflare/nimbus-docs/client";

export function initHeadingAnchors() {
  mount(
    ":is(.docs-content, [data-nb-heading-anchors]) :is(h2, h3, h4)[id]",
    (heading) => {
      const link = document.createElement("a");
      link.className = "heading-anchor";
      link.href = `#${heading.id}`;
      link.setAttribute(
        "aria-label",
        `Copy link to ${heading.textContent?.trim() || "section"}`,
      );
      link.addEventListener("click", () => {
        const status = document.getElementById("heading-anchor-status");
        if (status) status.textContent = "";
        navigator.clipboard?.writeText(link.href).then(
          () => {
            if (status) status.textContent = "Link copied to clipboard";
          },
          () => {},
        );
      });
      heading.append(link);
      return () => link.remove();
    },
  );
}
