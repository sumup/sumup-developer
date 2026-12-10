import { mount } from "@cloudflare/nimbus-docs/client";

export function initHeadingAnchors() {
  mount("a.heading-anchor", (link) => {
    if (!(link instanceof HTMLAnchorElement)) return () => {};

    const copyLink = () => {
      const status = document.getElementById("heading-anchor-status");
      if (status) status.textContent = "";
      navigator.clipboard?.writeText(link.href).then(
        () => {
          if (status) status.textContent = "Link copied to clipboard";
        },
        () => {},
      );
    };
    link.addEventListener("click", copyLink);
    return () => link.removeEventListener("click", copyLink);
  });
}
