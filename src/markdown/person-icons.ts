import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";
import { iconPath, personOf } from "./person.ts";

type HastPlugins = NonNullable<SatteriProcessorOptions["hastPlugins"]>;

export function personIcons(): HastPlugins[number] {
  return {
    name: "person-icons",
    element: {
      filter: ["a"],
      visit(node, ctx) {
        const { href } = node.properties;
        const person = typeof href === "string" ? personOf(href) : undefined;
        if (!person) return;
        ctx.setProperty(node, "className", ["kj-person"]);
        ctx.prependChild(node, {
          type: "element",
          tagName: "img",
          properties: { src: iconPath(person), alt: "", width: 20, height: 20, loading: "lazy" },
          children: [],
        });
      },
    },
  };
}
