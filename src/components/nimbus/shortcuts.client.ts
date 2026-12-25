import {
  mount,
  onShortcut,
  setSingleKeyShortcutsEnabled,
  SHORTCUTS_CHANGE,
  singleKeyShortcutsEnabled,
  syncShortcutHints,
} from "@cloudflare/nimbus-docs/client";
import { shortcuts } from "./shortcuts";

mount("[data-nb-shortcuts-toggle]", (element) => {
  const toggle = element as HTMLInputElement;
  const sync = () => {
    toggle.checked = singleKeyShortcutsEnabled();
  };
  const change = () => setSingleKeyShortcutsEnabled(toggle.checked);
  sync();
  syncShortcutHints();
  toggle.addEventListener("change", change);
  document.addEventListener(SHORTCUTS_CHANGE, sync);
  return () => {
    toggle.removeEventListener("change", change);
    document.removeEventListener(SHORTCUTS_CHANGE, sync);
  };
});

mount("[data-sidebar-filter]", (input) =>
  onShortcut(shortcuts.filterSidebar, (event) => {
    if (!input.getClientRects().length) return;
    event.preventDefault();
    input.focus();
  }),
);

mount("[data-page-navigation]", (nav) => {
  const remove = (["prev", "next"] as const).map((direction) => {
    const link = nav.querySelector<HTMLAnchorElement>(`a[rel="${direction}"]`);
    const key =
      direction === "prev" ? shortcuts.previousPage : shortcuts.nextPage;
    return onShortcut(key, (event) => {
      if (!link) return;
      event.preventDefault();
      link.click();
    });
  });
  return () => remove.forEach((unbind) => unbind());
});
