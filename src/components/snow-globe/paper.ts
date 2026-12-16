import * as THREE from "three";

export const palette = {
  ink: "#07182e",
  prussian: "#123c69",
  lapis: "#1769b0",
  petrol: "#095f70",
  frost: "#a9d7ee",
  ivory: "#f6ebd6",
  amber: "#ffc061",
};

export function paperResources() {
  const disposables: { dispose: () => void }[] = [];

  const track = <T extends { dispose: () => void }>(resource: T) => {
    disposables.push(resource);
    return resource;
  };

  return { track, dispose: () => disposables.forEach((item) => item.dispose()) };
}

type PaperResources = ReturnType<typeof paperResources>;

export function paperSurface(color: string) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.96 });
}

export function paperCut(
  { track }: PaperResources,
  shape: THREE.Shape,
  material: THREE.Material | THREE.Material[],
  depth: number,
) {
  const geometry = track(new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: false, curveSegments: 18,
  }));
  const mesh = new THREE.Mesh(geometry, material);
  return mesh;
}

export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function paperTexture(
  { track }: PaperResources,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = track(new THREE.CanvasTexture(canvas));
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Die-cut fir with a separate ridge and shallow needle embossing on its face. */
export function fir(
  resources: PaperResources,
  face: THREE.Material,
  edge: THREE.Material,
  needles?: THREE.LineBasicMaterial,
) {
  const tree = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 1);
  const boughs = [
    [0.083, 0.72], [0.128, 0.59], [0.178, 0.45], [0.225, 0.30], [0.27, 0.14],
  ];
  for (const [x, y] of boughs) {
    shape.quadraticCurveTo(x * 0.58, y + 0.035, x, y);
    shape.quadraticCurveTo(x * 0.90, y - 0.019, x * 0.59, y + 0.006);
  }
  shape.lineTo(0.051, 0.082);
  shape.lineTo(0.038, 0);
  shape.lineTo(-0.038, 0);
  shape.lineTo(-0.043, 0.078);
  for (const [x, y] of [...boughs].reverse()) {
    shape.quadraticCurveTo(-x * 0.86, y - 0.023, -x * 0.93, y - 0.011);
    shape.quadraticCurveTo(-x * 0.69, y + 0.035, -x * 0.58, y + 0.129);
  }
  shape.closePath();
  const cut = paperCut(resources, shape, [face, edge], 0.016);
  tree.add(cut);
  if (!needles) return tree;

  const marks: number[] = [0.001, 0.075, 0.018, 0.001, 0.89, 0.018];
  for (const [x, y] of boughs) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const t = i / 4;
        marks.push(
          side * x * t * 0.56, y + 0.096 - t * 0.049, 0.018,
          side * x * (0.24 + t * 0.62), y + 0.012 + (1 - t) * 0.027, 0.018,
        );
      }
    }
  }
  const geometry = resources.track(new THREE.BufferGeometry());
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(marks, 3));
  tree.add(new THREE.LineSegments(geometry, needles));
  return tree;
}

export function radialLight(resources: PaperResources, color: string, opacity: number) {
  return paperTexture(resources, 128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, color + Math.round(opacity * 255).toString(16).padStart(2, "0"));
    gradient.addColorStop(0.5, color + Math.round(opacity * 82).toString(16).padStart(2, "0"));
    gradient.addColorStop(1, color + "00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}
