import { generateImage } from "ai";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cutOutBackdrop } from "@/lib/cut-out";
import { OBJECT_IMAGE_MODEL } from "@/lib/object-image-model";
import { saveObject } from "@/lib/saved-objects";

/** Painting can take a while; give the request room to finish. */
export const maxDuration = 120;

const MAX_DESCRIPTION = 300;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"];

/**
 * Paints one object from the person's words, a photo of something, or both.
 * The style guide is the system prompt (the image API has no separate system
 * field, so it leads the prompt). The cabin is sent along for its look, and a
 * photo, when there is one, is the picture to paint.
 */
export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure("Describe the thing you'd like, or add a photo of it.", 400);
  }

  const typed = form.get("description");
  const subject = typeof typed === "string" ? typed.trim().slice(0, MAX_DESCRIPTION) : "";

  const photo = form.get("photo");
  let photoBytes: Uint8Array | null = null;
  if (photo instanceof File && photo.size > 0) {
    if (!PHOTO_TYPES.includes(photo.type)) {
      return failure("That photo is not a PNG, JPEG or WebP image. Try another.", 400);
    }
    if (photo.size > MAX_PHOTO_BYTES) {
      return failure("That photo is larger than 8 MB. Try a smaller one.", 400);
    }
    photoBytes = new Uint8Array(await photo.arrayBuffer());
  }

  if (!subject && !photoBytes) {
    return failure("Describe the thing you'd like, or add a photo of it.", 400);
  }

  try {
    const [guide, cabin] = await Promise.all([
      readFile(path.join(process.cwd(), "docs", "object-style-guide.md"), "utf8"),
      readFile(path.join(process.cwd(), "public", "scene", "cabin.png")),
    ]);

    const instructions = photoBytes
      ? `Subject: ${subject || "the object in the photo"}\n\n` +
        "The first picture is the photo to paint: paint its subject in this style. " +
        "The second picture is the cabin, for style only."
      : `Subject: ${subject}`;

    const { image } = await generateImage({
      model: OBJECT_IMAGE_MODEL,
      prompt: {
        images: photoBytes ? [photoBytes, cabin] : [cabin],
        text: `${guide}\n\n---\n\n${instructions}`,
      },
      abortSignal: request.signal,
    });

    // The model paints on a plain white backdrop; clear it so the picture
    // stands on the globe's own snow.
    const picture = cutOutBackdrop(image.uint8Array);
    const description = subject || "From a photo";

    try {
      const saved = await saveObject(description, picture);
      return Response.json({ imageUrl: saved.imageUrl, saved: true, object: saved });
    } catch (error) {
      // The picture is still made: show it, and say it was not kept.
      console.error("Saving a painted object failed", error);
      const imageDataUrl = `data:image/png;base64,${Buffer.from(picture).toString("base64")}`;
      return Response.json({
        imageUrl: imageDataUrl,
        saved: false,
        warning: "The picture is in your globe, but it could not be saved to your pictures.",
      });
    }
  } catch (error) {
    console.error("Painting an object failed", error);
    return failure(reasonFor(error), 502);
  }
}

function failure(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

/** The message the person sees: the provider's own words when there are some. */
function reasonFor(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "The picture could not be made. Try again.";
}
