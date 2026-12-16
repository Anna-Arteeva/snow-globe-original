import * as THREE from "three";
import {
  fir, palette, paperCut, paperResources, paperSurface, paperTexture, radialLight,
  seededRandom,
} from "./paper";

type Ridge = [number, number][];

function ridgeShape(points: Ridge, bottom: number) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], bottom);
  shape.lineTo(...points[0]);
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [nextX, nextY] = points[i + 1];
    shape.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
  }
  shape.lineTo(...points[points.length - 1]);
  shape.lineTo(points[points.length - 1][0], bottom);
  shape.closePath();
  return shape;
}

export function createInterior() {
  const group = new THREE.Group();
  const resources = paperResources();
  const { track } = resources;
  const random = seededRandom(24);

  function panel(width: number, height: number, material: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(width, height)), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }

  const sky = paperTexture(resources, 1536, 1024, (ctx) => {
    const wash = ctx.createLinearGradient(0, 0, 0, 1024);
    wash.addColorStop(0, "#07182e");
    wash.addColorStop(0.62, "#10335c");
    wash.addColorStop(1, "#30618a");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1536, 1024);
    for (let i = 0; i < 64; i++) {
      const x = 110 + random() * 1315;
      const y = 145 + random() * 495;
      const radius = 0.7 + random() * 1.8;
      ctx.globalAlpha = 0.22 + random() * 0.62;
      ctx.fillStyle = i % 6 === 0 ? palette.ivory : palette.frost;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.82;
    for (const [x, y, radius] of [[536, 320, 8], [914, 224, 10], [1010, 458, 6], [677, 460, 5]]) {
      ctx.beginPath();
      ctx.moveTo(x, y - radius);
      ctx.quadraticCurveTo(x + 1, y - 1, x + radius * 0.65, y);
      ctx.quadraticCurveTo(x + 1, y + 1, x, y + radius);
      ctx.quadraticCurveTo(x - 1, y + 1, x - radius * 0.65, y);
      ctx.quadraticCurveTo(x - 1, y - 1, x, y - radius);
      ctx.fill();
    }
  });
  panel(13, 8.67, track(new THREE.MeshBasicMaterial({ map: sky, toneMapped: false })), 0, 2.45, -5.45);

  const moonHalo = track(new THREE.MeshBasicMaterial({
    map: radialLight(resources, palette.frost, 0.17), transparent: true, depthWrite: false,
  }));
  panel(2.3, 2.3, moonHalo, 1.71, 2.71, -5.25);
  const moonTexture = paperTexture(resources, 256, 256, (ctx) => {
    const wash = ctx.createLinearGradient(40, 12, 242, 249);
    wash.addColorStop(0, "#fff2d9");
    wash.addColorStop(1, "#a0bfda");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "rgba(40,91,138,0.13)";
    for (const [x, y, r] of [[86, 79, 27], [164, 154, 40], [47, 137, 17], [153, 66, 14], [108, 188, 19]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const moon = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.34, 64)),
    track(new THREE.MeshBasicMaterial({ map: moonTexture, toneMapped: false })),
  );
  moon.position.set(1.71, 2.71, -5.2);
  group.add(moon);

  const cloudStock = track(paperSurface("#255784"));
  const cloudShade = track(paperSurface("#0d3458"));
  const cloudEdge = track(paperSurface("#467397"));
  for (const [x, y, z, scale, side] of [
    [-3.56, 2.86, -4.96, 1.26, 1],
    [2.07, 2.53, -4.98, 0.92, -1],
    [3.08, 2.79, -4.83, 0.68, 1],
  ]) {
    const outline = new THREE.Shape();
    outline.moveTo(-1.25, 0);
    outline.bezierCurveTo(-0.93, 0.018, -0.87, 0.16, -0.57, 0.148);
    outline.bezierCurveTo(-0.44, 0.149, -0.36, 0.39, -0.12, 0.33);
    outline.bezierCurveTo(0.06, 0.48, 0.34, 0.36, 0.38, 0.23);
    outline.bezierCurveTo(0.63, 0.25, 0.64, 0.04, 1.18, 0.015);
    outline.bezierCurveTo(0.83, -0.037, 0.42, -0.012, 0.16, -0.068);
    outline.bezierCurveTo(-0.10, -0.107, -0.24, 0.012, -0.48, -0.035);
    outline.bezierCurveTo(-0.77, -0.09, -0.95, -0.009, -1.25, 0);
    for (const [offset, material] of [[0, cloudShade], [0.06, cloudStock]] as const) {
      const cloud = paperCut(resources, outline, [material, cloudEdge], 0.03);
      cloud.position.set(x, y + offset, z + offset);
      cloud.scale.set(side * scale, scale, 1);
      group.add(cloud);
    }
  }

  const ridges: { points: Ridge; color: string; z: number }[] = [
    { z: -4.9, color: "#286099", points: [[-9, 1], [-5, 1.8], [-3.4, 2.7], [-2, 2.05], [-0.5, 1.38], [1, 1.7], [2.65, 2.55], [3.8, 2.8], [5.3, 2], [9, 1.75]] },
    { z: -4.47, color: "#194b80", points: [[-9, 1], [-6, 2.2], [-4.1, 2.35], [-3.1, 1.7], [-1.6, 1.35], [0, 1.56], [1.2, 2.04], [2.45, 1.9], [4.2, 2.26], [6, 1.73], [9, 1.12]] },
    { z: -3.92, color: "#12365e", points: [[-9, 1], [-5.7, 1.27], [-4.15, 1.7], [-2.37, 1.48], [-1, 1.05], [0.6, 0.9], [2.22, 1.44], [3.6, 1.63], [5.1, 1.35], [9, 1]] },
    { z: -3.35, color: "#24537e", points: [[-9, 0.8], [-4.6, 1.05], [-2.86, 0.78], [-1.07, 0.87], [0.31, 0.62], [1.64, 0.65], [3.09, 1.02], [5.3, 0.83], [9, 1.1]] },
  ];
  for (const { points, color, z } of ridges) {
    const face = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    const base = new THREE.Color(color);
    const light = new THREE.Color(palette.frost);
    const edge = track(new THREE.MeshBasicMaterial({ color: base.clone().lerp(light, 0.24) }));
    const cut = paperCut(resources, ridgeShape(points, 0.05), [face, edge], 0.085);
    const top = Math.max(...points.map(([, y]) => y));
    const vertices = cut.geometry.attributes.position;
    const colors = new Float32Array(vertices.count * 3);
    const shading = new THREE.Color();
    for (let i = 0; i < vertices.count; i++) {
      const height = Math.max(0, vertices.getY(i) / top);
      shading.copy(base).lerp(light, height ** 2 * 0.20).multiplyScalar(0.51 + height * 0.44);
      shading.toArray(colors, i * 3);
    }
    cut.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    cut.position.z = z;
    group.add(cut);
  }

  const forest = [
    [track(paperSurface("#15446b")), track(paperSurface("#386b92"))],
    [track(paperSurface("#0b2d50")), track(paperSurface("#23547f"))],
    [track(paperSurface("#24587d")), track(paperSurface("#6093b1"))],
  ];
  for (let layer = 0; layer < forest.length; layer++) {
    const [face, edge] = forest[layer];
    const emboss = layer === 2
      ? track(new THREE.LineBasicMaterial({ color: "#5687a5", transparent: true, opacity: 0.32 }))
      : undefined;
    const count = layer === 2 ? 10 : 23;
    for (let i = 0; i < count; i++) {
      const x = (i / (count - 1) - 0.5) * (layer === 2 ? 10.5 : 12);
      const distance = Math.min(Math.abs(x) * 0.34, 1);
      const tree = fir(resources, face, edge, emboss);
      tree.position.set(x + (random() - 0.5) * 0.32, 0.34 + distance * 0.27, -4.49 + layer * 0.63 + random() * 0.08);
      tree.scale.setScalar(0.35 + distance * (0.37 + layer * 0.3) + random() * 0.48);
      tree.rotation.z = (random() - 0.5) * 0.11;
      group.add(tree);
    }
  }

  // Separate faces and bevels make the arched surround read as stacked stock.
  const arch = (width: number, crown: number, spring: number, z: number, face: string, edge: string) => {
    const surround = new THREE.Shape();
    surround.moveTo(-18, -2);
    surround.lineTo(18, -2);
    surround.lineTo(18, 12);
    surround.lineTo(-18, 12);
    surround.closePath();
    const opening = new THREE.Path();
    opening.moveTo(-width, 0.12);
    opening.lineTo(width, 0.12);
    opening.lineTo(width, spring);
    opening.bezierCurveTo(width, crown, width * 0.32, crown, 0, crown);
    opening.bezierCurveTo(-width * 0.32, crown, -width, crown, -width, spring);
    opening.closePath();
    surround.holes.push(opening);
    const mesh = paperCut(resources, surround, [track(paperSurface(face)), track(paperSurface(edge))], 0.075);
    mesh.position.z = z;
    group.add(mesh);
  };
  arch(3.20, 3.50, 2.33, -2.92, "#34678f", "#74a0bd");
  arch(3.30, 3.59, 2.36, -2.80, "#19436a", "#39769f");
  arch(3.42, 3.71, 2.39, -2.68, "#0e2948", "#20496f");

  const board = paperTexture(resources, 1024, 1024, (ctx) => {
    ctx.fillStyle = "#122c4b";
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 9300; i++) {
      const x = random() * 1024;
      const y = random() * 1024;
      ctx.fillStyle = i % 2 ? "rgba(167,206,226,.055)" : "rgba(0,12,30,.13)";
      ctx.fillRect(x, y, 1 + random() * 6, 0.7 + random() * 1.1);
    }
    for (const y of [50, 350, 650, 950]) {
      ctx.fillStyle = "#0a2039";
      ctx.fillRect(0, y, 1024, 2);
      ctx.fillStyle = "#1b3958";
      ctx.fillRect(0, y + 2, 1024, 1);
    }
  });
  board.wrapS = board.wrapT = THREE.RepeatWrapping;
  board.repeat.set(5, 4);
  board.anisotropy = 8;
  const desk = panel(26, 14, track(new THREE.MeshStandardMaterial({ map: board, roughness: 1 })), 0, 0, 4.2);
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;

  const contactShadow = panel(3.6, 2.7, track(new THREE.MeshBasicMaterial({
    map: radialLight(resources, palette.ink, 0.86), transparent: true, depthWrite: false,
  })), 0.14, 0.006, 0.20);
  contactShadow.rotation.x = -Math.PI / 2;

  // A vellum lantern keeps the warm accent localized to the right of the globe.
  const lantern = new THREE.Group();
  const stock = track(paperSurface("#692f35"));
  const vellum = track(new THREE.MeshBasicMaterial({ color: palette.amber, toneMapped: false }));
  const brass = track(paperSurface("#b07652"));
  const lanternBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.155, 0.19, 0.42, 6)), vellum);
  lanternBody.position.y = 0.33;
  lantern.add(lanternBody);
  for (const [radius, height, y, material] of [
    [0.24, 0.05, 0.034, stock], [0.21, 0.035, 0.075, brass],
    [0.20, 0.085, 0.117, stock], [0.195, 0.045, 0.55, brass],
    [0.165, 0.075, 0.60, stock],
  ] as const) {
    const ring = new THREE.Mesh(track(new THREE.CylinderGeometry(radius, radius, height, 6)), material);
    ring.position.y = y;
    lantern.add(ring);
  }
  const ribGeometry = track(new THREE.BoxGeometry(0.022, 0.47, 0.034));
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeometry, stock);
    rib.position.set(Math.sin(angle) * 0.173, 0.33, Math.cos(angle) * 0.173);
    rib.rotation.y = angle;
    rib.rotateX(-0.075);
    lantern.add(rib);
  }
  const handle = new THREE.Mesh(track(new THREE.TorusGeometry(0.077, 0.012, 6, 24)), brass);
  handle.position.y = 0.673;
  lantern.add(handle);
  lantern.position.set(2.33, 0, -0.74);
  lantern.rotation.y = 0.18;
  group.add(lantern);

  const lanternGlow = new THREE.PointLight("#ffad66", 2.6, 3.2, 2);
  lanternGlow.position.set(2.22, 0.43, -0.52);
  group.add(lanternGlow);

  const key = new THREE.DirectionalLight("#eef4f8", 2.12);
  key.position.set(-3.4, 5.1, 3.2);
  key.target.position.set(0, 0.65, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -3.6;
  key.shadow.camera.right = key.shadow.camera.top = 3.6;
  key.shadow.bias = -0.00035;
  key.shadow.normalBias = 0.018;

  const rim = new THREE.DirectionalLight("#7ebfff", 1.3);
  rim.position.set(1.1, 3.6, -3.5);
  group.add(key, key.target, rim, new THREE.HemisphereLight("#b2d8ff", "#30496b", 1.3));

  return { group, dispose: resources.dispose };
}
