import sharp from "sharp";
import { readGeneration } from "@/lib/generations";

/** Serves a saved picture from the private Blob store; ?thumb gives a small one. */
export async function GET(request: Request, context: RouteContext<"/api/generations/[id]">) {
  const { id } = await context.params;
  const stream = await readGeneration(id);
  if (!stream) return new Response("Not found", { status: 404 });

  const headers = {
    "Content-Type": "image/png",
    // A saved picture never changes.
    "Cache-Control": "private, max-age=31536000, immutable",
  };
  if (!new URL(request.url).searchParams.has("thumb")) {
    return new Response(stream, { headers });
  }
  const png = await new Response(stream).arrayBuffer();
  const thumb = await sharp(png).resize({ width: 96, height: 96, fit: "inside" }).png().toBuffer();
  return new Response(new Uint8Array(thumb), { headers });
}
