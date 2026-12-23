import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { afterEach, expect, it, vi } from "vitest";
import Button from "./Button";
import { CopyPaste } from "@sumup-oss/icons";

afterEach(() => vi.unstubAllEnvs());

it("renders the copy icon with a text label under Circuit's development validation", () => {
  vi.stubEnv("NODE_ENV", "development");
  const html = renderToStaticMarkup(
    createElement(Button, {
      label: "Copy setup prompt",
      icon: CopyPaste,
      type: "button",
    }),
  );
  const dom = new JSDOM(html);
  try {
    const button = dom.window.document.querySelector("button")!;
    expect(button.textContent).toContain("Copy setup prompt");
    expect(button.querySelector("svg")).toBeTruthy();
  } finally {
    dom.window.close();
  }
});
