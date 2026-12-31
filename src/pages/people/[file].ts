import type { APIRoute } from "astro";
import { getPeople } from "../../data/people";

export async function getStaticPaths() {
  return (await getPeople()).map(({ file, body }) => ({ params: { file }, props: { body } }));
}

export const GET: APIRoute<{ body: Uint8Array<ArrayBuffer> }> = ({ props }) => new Response(props.body);
