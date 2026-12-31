import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";
import { newTab } from "../data/new-tab.ts";

type HastPlugins = NonNullable<SatteriProcessorOptions["hastPlugins"]>;

export function newTabLinks(site: string): HastPlugins[number] {
  return {
    name: "new-tab-links",
    element: {
      filter: ["a"],
      visit(node, ctx) {
        const { href } = node.properties;
        if (typeof href !== "string" || new URL(href, site).origin === site) return;
        for (const [name, value] of Object.entries(newTab)) ctx.setProperty(node, name, value);
      },
    },
  };
}
