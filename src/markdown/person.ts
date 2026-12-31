export interface Person {
  place: "github" | "x";
  id: string;
}

const PROFILE = /^https:\/\/(github|x|twitter)\.com\/(\w[\w-]*)\/?$/;

export function personOf(href: string): Person | undefined {
  const [, host, id] = PROFILE.exec(href) ?? [];
  if (!host || !id) return undefined;
  return { place: host === "github" ? "github" : "x", id: id.toLowerCase() };
}

export const iconPath = ({ place, id }: Person) => `/people/${place}-${id}.webp`;
