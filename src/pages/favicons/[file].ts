import type { APIRoute } from "astro";
import { favicons } from "../../data/favicons";

export function getStaticPaths() {
  return favicons
    .flatMap(({ icon, dark }) => (dark ? [icon, dark] : [icon]))
    .map(({ file, body }) => ({ params: { file }, props: { body } }));
}

export const GET: APIRoute<{ body: ArrayBuffer }> = ({ props }) => new Response(props.body);
