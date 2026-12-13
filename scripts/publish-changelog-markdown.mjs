import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import TurndownService from "turndown";
import { listFiles } from "./lib/files.mjs";

/** Publishes the custom changelog routes that are outside Nimbus's collections. */
export async function publishChangelogMarkdown(dir) {
  const changelog = fileURLToPath(new URL("changelog/", dir));
  const converter = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
  });

  for (const file of await listFiles(changelog)) {
    if (basename(file) !== "index.html") continue;

    const dom = new JSDOM(await readFile(file, "utf8"));
    try {
      const { document } = dom.window;
      const main = document.querySelector("main");
      assert(main, `Missing changelog content in ${file}`);
      for (const node of main.querySelectorAll(
        "script, style, svg, template, .heading-anchor",
      )) {
        node.remove();
      }
      for (const block of main.querySelectorAll("pre[data-language] > code")) {
        block.classList.add(`language-${block.parentElement.dataset.language}`);
      }
      for (const item of main.querySelectorAll(".metaItem + .metaItem")) {
        item.prepend(" · ");
      }
      for (const panel of main.querySelectorAll("[data-nb-tab-label]")) {
        const label = document.createElement("strong");
        label.textContent = panel.dataset.nbTabLabel;
        const heading = document.createElement("p");
        heading.append(label);
        panel.prepend(heading);
      }
      const markdown = converter.turndown(main);
      await writeFile(join(dirname(file), "index.md"), `${markdown}\n`);
    } finally {
      dom.window.close();
    }
  }
}
