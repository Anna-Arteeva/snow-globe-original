import { readFile } from "node:fs/promises";
import path from "node:path";
import { generateImage } from "ai";
import sharp from "sharp";
import { saveGeneration, type Generation } from "@/lib/generations";

const MODEL = "microsoft/mai-image-2.6";
const MAX_SUBJECT_LENGTH = 300;
// The form shrinks photos well below this; Vercel caps request bodies at 4.5 MB.
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

const FROM_PHOTO =
  "Recreate what the first image shows as a character or object in this style. Keep what makes it recognisable: the colours, clothing, hair, markings, accessories and pose. Leave out the photo's background.";

const prompt = (subject: string, hasPhoto: boolean) => `STYLE: A polished 3D animated-film render, matching the rendering style of the ${hasPhoto ? "second" : "reference"} image. Fully volumetric, rounded forms, not flat and not layered. Soft, dense texture with fine detail along the silhouette. Characters and animals have chunky, cute proportions, large glossy eyes and a friendly expression. Saturated warm colours with smooth gradients. Warm, soft studio key light from the front, gentle ambient fill, subtle soft shading, no hard outlines. Not paper craft, not cut-out, not flat vector, not clay.

Use the ${hasPhoto ? "second image" : "reference"} only for its style. Do not draw the pelican or the bicycle unless the subject asks for them.

SUBJECT: ${hasPhoto ? `${FROM_PHOTO} ${subject}` : subject}

The subject is a single freestanding object or group that fits in a snow globe, shown whole. No text.

BACKGROUND: One flat solid pure magenta #FF00FF. No ground, no scenery, no shadow on the background. Subject centred with a small margin.`;

/** Turns the magenta background transparent and trims to the subject. */
async function cutOut(image: Uint8Array) {
  const { data, info } = await sharp(image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const spill = Math.min(data[i], data[i + 2]) - data[i + 1];
    if (spill > 70) data[i + 3] = 0;
    else if (spill > 20) {
      data[i] -= spill;
      data[i + 2] -= spill;
    }
  }
  return sharp(data, { raw: info })
    .trim()
    .resize({ width: 960, height: 960, fit: "inside" })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const subject = String(form?.get("subject") ?? "").trim();
  const upload = form?.get("photo");
  const photo = upload instanceof File && upload.size > 0 ? upload : null;
  const invalid = (error: string) => Response.json({ error }, { status: 400 });

  if (!subject && !photo) return invalid("Add a photo or describe the picture.");
  if (subject.length > MAX_SUBJECT_LENGTH) {
    return invalid(`Keep the description under ${MAX_SUBJECT_LENGTH} characters.`);
  }
  if (photo && (photo.type !== "image/jpeg" || photo.size > MAX_PHOTO_BYTES)) {
    return invalid("That photo couldn't be used. Try another one.");
  }

  try {
    const reference = await readFile(
      path.join(process.cwd(), "public", "scene", "pelican.png"),
    );
    const images = photo
      ? [new Uint8Array(await photo.arrayBuffer()), reference]
      : [reference];
    const text = prompt(subject, photo !== null);
    const { image } = await generateImage({
      model: MODEL,
      prompt: { images, text },
      aspectRatio: "4:3",
      maxRetries: 0,
      abortSignal: request.signal,
    });
    const png = await cutOut(image.uint8Array);

    // A picture that can't be saved is still worth showing.
    let generation: Generation | null = null;
    try {
      generation = await saveGeneration({
        png,
        subject,
        fromPhoto: photo !== null,
        model: MODEL,
        prompt: text,
      });
    } catch (error) {
      console.error("Saving the picture failed", error);
    }
    return Response.json({
      image: `data:image/png;base64,${png.toString("base64")}`,
      generation,
    });
  } catch (error) {
    console.error("Image generation failed", error);
    return Response.json(
      { error: "The picture couldn't be generated. Try again in a moment." },
      { status: 502 },
    );
  }
}
