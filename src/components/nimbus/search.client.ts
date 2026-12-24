import { mount } from "@cloudflare/nimbus-docs/client";
import type { SearchResult } from "@cloudflare/nimbus-docs/types";

interface PagefindResultData {
  url: string;
  excerpt?: string;
  meta?: { title?: string };
  sub_results?: Array<{ title?: string; url?: string; excerpt?: string }>;
}

interface PageResult extends SearchResult {
  subResults?: SearchResult[];
}

interface PagefindApi {
  init(): Promise<void>;
  search(query: string): Promise<{
    results: Array<{ data(): Promise<PagefindResultData> }>;
  }>;
}

let pagefind: PagefindApi | undefined;

async function search(query: string): Promise<PageResult[]> {
  if (!pagefind) {
    const base = new URL(
      import.meta.env.BASE_URL ?? "/",
      window.location.origin,
    );
    const url = new URL("pagefind/pagefind.js", base);
    pagefind = (await import(/* @vite-ignore */ url.href)) as PagefindApi;
    await pagefind.init();
  }

  const response = await pagefind.search(query);
  const results = await Promise.all(
    response.results.slice(0, 10).map((result) => result.data()),
  );

  return results.map((page) => {
    const matches = new Map<string, SearchResult>();
    const sections = page.sub_results ?? [];
    const intro = sections.some((section) => section.title === "Overview")
      ? "Introduction"
      : "Overview";
    for (const section of sections) {
      if (!section.url || !section.title || !section.excerpt) continue;
      // Pagefind uses #_top for matches in the page introduction.
      const url = section.url === page.url + "#_top" ? page.url : section.url;
      if (matches.has(url)) continue;
      matches.set(url, {
        title: url === page.url ? intro : section.title,
        url,
        snippet: section.excerpt,
      });
      if (matches.size === 3) break;
    }
    return {
      title: page.meta?.title ?? "Untitled",
      url: page.url,
      snippet: page.excerpt,
      subResults: [...matches.values()],
    };
  });
}

type SearchDialog = HTMLDialogElement & { openSearch?: () => void };

let globalListenersBound = false;

function getDialog(): SearchDialog | null {
  return document.querySelector<SearchDialog>("[data-search-dialog]");
}

function bindGlobalListeners() {
  if (globalListenersBound) return;
  globalListenersBound = true;

  document.addEventListener("click", (event) => {
    if (!(event.target as Element | null)?.closest("[data-search-trigger]")) {
      return;
    }
    getDialog()?.openSearch?.();
  });

  document.addEventListener("keydown", (event) => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") {
      return;
    }
    const dialog = getDialog();
    if (!dialog) return;
    event.preventDefault();
    if (dialog.open) dialog.close();
    else dialog.openSearch?.();
  });
}

export function initSearchDialog(
  element: HTMLElement,
  searchQuery: (query: string) => Promise<PageResult[]> = search,
) {
  const dialog = element as SearchDialog;
  const input = dialog.querySelector<HTMLInputElement>("[data-search-input]");
  const results = dialog.querySelector<HTMLElement>("[data-search-results]");
  const empty = dialog.querySelector<HTMLElement>("[data-search-empty]");
  const close = dialog.querySelector<HTMLButtonElement>("[data-search-close]");
  if (!input || !results || !empty || !close) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let activeIndex = -1;
  let requestId = 0;

  const invalidateSearch = () => {
    requestId++;
    clearTimeout(timer);
  };

  const options = () =>
    Array.from(results.querySelectorAll<HTMLAnchorElement>('[role="option"]'));

  const setActive = (index: number, scroll = false) => {
    const items = options();
    items[activeIndex]?.setAttribute("aria-selected", "false");
    activeIndex = Math.max(-1, Math.min(index, items.length - 1));
    const active = items[activeIndex];
    if (active) {
      active.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", active.id);
      if (scroll) active.scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  };

  const clear = () => {
    results.replaceChildren(empty);
    results.scrollTop = 0;
    input.setAttribute("aria-expanded", "false");
    setActive(-1);
  };

  const renderGroup = (
    page: PageResult,
    index: number,
    terms: RegExp | null,
  ) => {
    const group = document.createElement("div");
    group.setAttribute("role", "group");
    const label = document.createElement("p");
    label.className = "search-page";
    label.id = `search-page-${index}`;
    label.textContent = page.title;
    group.setAttribute("aria-labelledby", label.id);
    group.append(label);

    const matches = page.subResults?.length ? page.subResults : [page];
    matches.forEach((match, position) => {
      const link = document.createElement("a");
      link.id = `search-result-${index}-${position}`;
      link.className = "search-result";
      link.href = match.url;
      link.tabIndex = -1;
      link.setAttribute("role", "option");
      link.setAttribute("aria-selected", "false");

      const title = document.createElement("span");
      title.id = link.id + "-title";
      title.className = "search-title";
      const parts = terms ? match.title.split(terms) : [match.title];
      parts.forEach((text, i) => {
        if (i % 2 === 0) {
          title.append(text);
        } else {
          const mark = document.createElement("mark");
          mark.textContent = text;
          title.append(mark);
        }
      });
      link.setAttribute("aria-labelledby", title.id);
      link.append(title);

      if (match.snippet) {
        const snippet = document.createElement("span");
        snippet.id = link.id + "-snippet";
        snippet.className = "search-snippet";
        snippet.innerHTML = match.snippet;
        link.setAttribute("aria-describedby", snippet.id);
        link.append(snippet);
      }
      group.append(link);
    });
    return group;
  };

  results.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch" || !(event.target instanceof Element))
        return;
      const link = event.target.closest<HTMLAnchorElement>('[role="option"]');
      if (link && link.getAttribute("aria-selected") !== "true") {
        setActive(options().indexOf(link));
      }
    },
    { signal },
  );

  const runSearch = async (query: string, id: number) => {
    clear();
    empty.hidden = false;
    empty.textContent = "Searching…";
    try {
      const found = await searchQuery(query);
      if (signal.aborted || id !== requestId) return;
      empty.hidden = found.length > 0;
      empty.textContent = found.length ? "" : "No results found.";
      // Pagefind marks excerpts, but returns headings as plain text.
      const words = query.match(/[\p{L}\p{N}_]+/gu);
      const terms = words ? new RegExp(`(${words.join("|")})`, "iu") : null;
      found.forEach((page, index) =>
        results.append(renderGroup(page, index, terms)),
      );
      if (found.length) setActive(0);
      input.setAttribute("aria-expanded", String(found.length > 0));
    } catch {
      if (signal.aborted || id !== requestId) return;
      empty.hidden = false;
      empty.textContent = "Search is available after a production build.";
    }
  };

  input.addEventListener(
    "input",
    () => {
      invalidateSearch();
      setActive(-1);
      const id = requestId;
      timer = setTimeout(() => {
        const query = input.value.trim();
        if (query) void runSearch(query, id);
        else {
          clear();
          empty.hidden = false;
          empty.textContent = "Type to search…";
        }
      }, 150);
    },
    { signal },
  );

  dialog.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dialog.close();
      } else if (event.target !== input || event.isComposing) {
        return;
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive(activeIndex + 1, true);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive(Math.max(0, activeIndex - 1), true);
      } else if (event.key === "Enter" && activeIndex >= 0) {
        event.preventDefault();
        options()[activeIndex]?.click();
      }
    },
    { signal },
  );

  close.addEventListener("click", () => dialog.close(), { signal });
  dialog.addEventListener("close", invalidateSearch, { signal });
  dialog.addEventListener(
    "click",
    (event) => {
      if (event.target === dialog) dialog.close();
    },
    { signal },
  );

  dialog.openSearch = () => {
    invalidateSearch();
    if (!dialog.open) dialog.showModal();
    input.value = "";
    clear();
    empty.hidden = false;
    empty.textContent = "Type to search…";
    input.focus();
  };

  return () => {
    controller.abort();
    invalidateSearch();
    delete dialog.openSearch;
  };
}

mount("[data-search-dialog]", initSearchDialog);

bindGlobalListeners();
