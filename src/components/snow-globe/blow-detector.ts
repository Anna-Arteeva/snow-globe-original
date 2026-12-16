import type { FaceLandmarker } from "@mediapipe/tasks-vision";

/**
 * Watches the camera with MediaPipe's face landmarker and reports when the
 * person blows: lips pushed into an "o" (mouthFunnel / mouthPucker), often
 * with puffed cheeks, while the jaw stays mostly closed.
 */

// Keep in step with the installed @mediapipe/tasks-vision version.
const WASM_BASE =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

/** Smoothed level above which a blow starts. */
const ON_LEVEL = 0.5;
/** Level the mouth must relax below before a new blow can start. */
const OFF_LEVEL = 0.3;
/** How long the level must stay high before it counts, in ms. */
const HOLD_MS = 120;
/** While someone keeps blowing, send a fresh gust this often, in ms. */
const REPEAT_MS = 1600;

export type BlowDetector = { stop: () => void };

export type BlowDetectorOptions = {
  /** Receives the camera stream; shown as a mirrored preview. */
  video: HTMLVideoElement;
  onBlow: () => void;
  /** Smoothed blow level each frame, 0..1, or null when no face is seen. */
  onLevel?: (level: number | null) => void;
  /** Cancels start-up; the camera is released if it was already opened. */
  signal?: AbortSignal;
};

export async function startBlowDetector({
  video,
  onBlow,
  onLevel,
  signal,
}: BlowDetectorOptions): Promise<BlowDetector> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
  if (signal?.aborted) {
    for (const track of stream.getTracks()) track.stop();
    signal.throwIfAborted();
  }

  let landmarker: FaceLandmarker | null = null;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
    landmarker?.close();
    landmarker = null;
  };

  try {
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    const [, created] = await Promise.all([
      video.play(),
      createLandmarker(),
    ]);
    landmarker = created;
    signal?.throwIfAborted();
  } catch (error) {
    stop();
    throw error;
  }
  signal?.addEventListener("abort", stop, { once: true });

  let level = 0;
  let armed = true;
  let highSince = -1;
  let lastBlow = -Infinity;
  let lastVideoTime = -1;

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    if (!landmarker || video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;

    const result = landmarker.detectForVideo(video, now);
    const shapes = result.faceBlendshapes[0]?.categories;
    if (!shapes) {
      level = 0;
      highSince = -1;
      armed = true;
      onLevel?.(null);
      return;
    }

    level += (blowScore(shapes) - level) * 0.45;
    onLevel?.(level);

    if (level >= ON_LEVEL) {
      if (highSince < 0) highSince = now;
      const held = now - highSince >= HOLD_MS;
      if (held && (armed || now - lastBlow >= REPEAT_MS)) {
        armed = false;
        lastBlow = now;
        onBlow();
      }
    } else {
      highSince = -1;
      if (level < OFF_LEVEL) armed = true;
    }
  };
  frame = requestAnimationFrame(loop);

  return { stop };
}

async function createLandmarker() {
  const { FaceLandmarker, FilesetResolver } = await import(
    "@mediapipe/tasks-vision"
  );
  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO" as const,
    numFaces: 1,
    outputFaceBlendshapes: true,
  });
  try {
    return await FaceLandmarker.createFromOptions(fileset, options("GPU"));
  } catch {
    return await FaceLandmarker.createFromOptions(fileset, options("CPU"));
  }
}

/** How much the face looks like it is blowing, 0..1. */
function blowScore(shapes: { categoryName: string; score: number }[]) {
  const get = (name: string) =>
    shapes.find((shape) => shape.categoryName === name)?.score ?? 0;
  const rounded = Math.max(get("mouthFunnel"), get("mouthPucker"));
  const cheeks = get("cheekPuff");
  // A wide-open jaw is an "oh" or a yawn, not a blow.
  const jaw = Math.max(0, get("jawOpen") - 0.35);
  return Math.min(1, Math.max(0, rounded + cheeks * 0.5 - jaw * 1.5));
}
