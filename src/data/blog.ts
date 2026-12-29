import data from "./blog-posts.json";

/** サイト内のブログの記事。公開してよい物だけを blog-posts.json に入れる */
export interface BlogPost {
  key: string;
  title: string;
  /** ISO 8601 の日時 */
  date: string;
  /** 記事の HTML */
  body: string;
}

export const posts: BlogPost[] = data;
