import { listObjects } from "@/lib/saved-objects";

/** Every picture made so far, most recent first. */
export async function GET() {
  try {
    const objects = await listObjects();
    return Response.json({ objects }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Listing saved objects failed", error);
    return Response.json(
      { error: "Your pictures could not be loaded. Try again.", objects: [] },
      { status: 502 },
    );
  }
}
