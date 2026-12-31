import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const posts = defineCollection({
  loader: glob({
    base: process.env.POSTS_SAMPLE === "on" ? "./tests/posts" : "./src/content/posts",
    pattern: "*/index.md",
  }),
  schema: z.strictObject({
    title: z.string().min(1),
    date: z.date(),
    description: z.string().min(1),
    updated: z.date().optional(),
  }),
});

export const collections = { posts };
