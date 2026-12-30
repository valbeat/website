import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/**
 * 記事。1記事1フォルダで、フォルダ名が住所（/posts/<名前>/）になる。
 * 公開してよい物だけを置く。POSTS_SAMPLE=on の時は、画面テスト用の見本を読む。
 */
const posts = defineCollection({
  loader: glob({
    base: process.env.POSTS_SAMPLE === "on" ? "./tests/posts" : "./src/content/posts",
    pattern: "*/index.md",
  }),
  schema: z.strictObject({
    title: z.string().min(1),
    /** 公開した日 */
    date: z.date(),
    /** 1文の説明。検索の結果と、共有した時に出る */
    description: z.string().min(1),
    /** 中身を直した日 */
    updated: z.date().optional(),
  }),
});

export const collections = { posts };
