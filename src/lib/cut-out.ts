import { PNG } from "pngjs";

/** A pixel counts as backdrop when it is light and nearly grey. */
const BACKDROP_MIN = 228;
const BACKDROP_MAX_SPREAD = 24;
/** Anywhere in the picture, near-pure white and colourless counts as backdrop. */
const WALLED_MIN = 240;
const WALLED_MAX_SPREAD = 12;

/**
 * Makes the plain light backdrop around a picture transparent. Starts at the
 * edges of the image and only clears light, grey pixels connected to them, so
 * light parts inside the picture (highlights, snow) stay opaque.
 */
export function cutOutBackdrop(png: Uint8Array): Uint8Array {
  const image = PNG.sync.read(Buffer.from(png));
  const { width, height, data } = image;
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];

  const isBackdrop = (pixel: number) => {
    const i = pixel * 4;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const low = Math.min(r, g, b);
    return low >= BACKDROP_MIN && Math.max(r, g, b) - low <= BACKDROP_MAX_SPREAD;
  };
  const enqueue = (pixel: number) => {
    if (seen[pixel] || !isBackdrop(pixel)) return;
    seen[pixel] = 1;
    stack.push(pixel);
  };

  for (let x = 0; x < width; x++) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }

  while (stack.length) {
    const pixel = stack.pop()!;
    data[pixel * 4 + 3] = 0;
    const x = pixel % width;
    const y = (pixel - x) / width;
    if (x > 0) enqueue(pixel - 1);
    if (x < width - 1) enqueue(pixel + 1);
    if (y > 0) enqueue(pixel - width);
    if (y < height - 1) enqueue(pixel + width);
  }

  // Backdrop can also be walled in, such as the space inside a handle. Pure
  // white there is never part of a painted object, so clear it too.
  for (let pixel = 0; pixel < width * height; pixel++) {
    const i = pixel * 4;
    const low = Math.min(data[i], data[i + 1], data[i + 2]);
    const spread = Math.max(data[i], data[i + 1], data[i + 2]) - low;
    if (low >= WALLED_MIN && spread <= WALLED_MAX_SPREAD) data[i + 3] = 0;
  }

  return cropToVisible(image);
}

/**
 * Crops a picture to its visible pixels, so its bottom edge is the lowest
 * thing you can see. The globe seats that edge on the snow.
 */
function cropToVisible(image: PNG): Uint8Array {
  const { width, height, data } = image;
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return new Uint8Array(PNG.sync.write(image));

  const cropped = new PNG({ width: right - left + 1, height: bottom - top + 1 });
  const rowBytes = cropped.width * 4;
  for (let y = 0; y < cropped.height; y++) {
    const from = ((top + y) * width + left) * 4;
    cropped.data.set(data.subarray(from, from + rowBytes), y * rowBytes);
  }
  return new Uint8Array(PNG.sync.write(cropped));
}
