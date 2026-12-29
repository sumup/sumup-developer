import type { ApiNavItem } from "@cloudflare/nimbus-docs/api";
import type { SidebarItem } from "@cloudflare/nimbus-docs/types";
import type { TagOverviewSource } from "./reference";

function objectLinks(tag?: TagOverviewSource): SidebarItem[] {
  const objects = tag?.coreObjects ?? [];
  return objects.map(({ title, href }, order) => ({
    type: "link",
    label: `${title} object`,
    href,
    order: order - objects.length,
  }));
}

// Adapt Nimbus's prepared navigation to the portal's shared renderer.
export function apiSidebar(
  items: ApiNavItem[],
  tags: Readonly<Record<string, TagOverviewSource>> = {},
): SidebarItem[] {
  return items.flatMap((item, order): SidebarItem[] => {
    const objects = objectLinks(tags[item.href ?? ""]);
    if (item.children.length > 0 || objects.length > 0)
      return [
        {
          type: "group",
          label: item.label,
          order,
          indexHref: item.href,
          indexIsCurrent: item.active,
          collapsed: !item.expanded,
          children: [...objects, ...apiSidebar(item.children, tags)],
        },
      ];
    if (!item.href) return [];
    return [
      {
        type: "link",
        label: item.label,
        href: item.href,
        order,
        isCurrent: item.active,
      },
    ];
  });
}

export const API_HOME_CHUNK_SIZE = 150;
