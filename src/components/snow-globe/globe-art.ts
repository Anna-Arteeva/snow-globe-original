import * as THREE from "three";
import {
  fir, palette, paperCut, paperResources, paperSurface, paperTexture, radialLight,
  seededRandom,
} from "./paper";

export function createGlobeArt(floorY: number) {
  const resources = paperResources();
  const { track } = resources;
  const group = new THREE.Group();
  const random = seededRandom(67);

  const board = paperTexture(resources, 1024, 256, (ctx) => {
    const wash = ctx.createLinearGradient(0, 0, 0, 256);
    wash.addColorStop(0, "#316c9f");
    wash.addColorStop(0.44, "#22517e");
    wash.addColorStop(1, palette.prussian);
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 5500; i++) {
      ctx.fillStyle = i % 2 ? "rgba(178,214,240,.085)" : "rgba(3,15,32,.15)";
      ctx.fillRect(random() * 1024, random() * 256, 1 + random() * 4, 0.65);
    }
  });
  board.wrapS = THREE.RepeatWrapping;
  board.anisotropy = 8;
  const base = track(new THREE.MeshStandardMaterial({ map: board, roughness: 0.94 }));

  // A glass outline and a few reflected arcs keep the chamber transparent at its centre.
  const glass = track(new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uRim: { value: new THREE.Color("#8bc2e9") },
      uLight: { value: new THREE.Color("#e4f2fc") },
      uTint: { value: new THREE.Color("#0d2d4c") },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = -viewPosition.xyz;
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRim;
      uniform vec3 uLight;
      uniform vec3 uTint;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec3 n = normalize(vNormal);
        float facing = clamp(dot(n, normalize(vView)), 0.0, 1.0);
        float edge = pow(1.0 - facing, 3.7);
        float left = smoothstep(0.26, 0.9, dot(n.xy, vec2(-0.73, 0.68)));
        float right = smoothstep(0.28, 0.91, dot(n.xy, vec2(0.87, -0.28)));
        float brightBand = (facing - 0.31) / 0.083;
        float softBand = (facing - 0.38) / 0.14;
        float brightArc = exp(-brightBand * brightBand) * left;
        float softArc = exp(-softBand * softBand) * right;
        float sheen = brightArc + softArc * 0.34;
        float opacity = 0.065 + edge * (0.31 + left * 0.24) + sheen * 0.40;
        float lowerGlass = smoothstep(-0.64, -0.29, n.y);
        gl_FragColor = vec4(
          mix(mix(uTint, uRim, smoothstep(0.02, 0.5, edge)), uLight, sheen * 0.76),
          opacity * lowerGlass
        );
        #include <colorspace_fragment>
      }
    `,
  }));

  const indigo = track(paperSurface("#092242"));
  const lapis = track(paperSurface(palette.lapis));
  const paleEdge = track(paperSurface("#70a0bb"));
  const gilt = track(paperSurface("#ba9466"));

  function band(radius: number, y: number, height: number, material: THREE.Material) {
    const mesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius, radius, height, 96, 1, true)),
      material,
    );
    mesh.position.y = y;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  band(1.036, 0.052, 0.068, indigo);
  band(1.023, 0.098, 0.023, lapis);
  band(1.005, 0.138, 0.027, lapis);
  band(0.896, 0.524, 0.030, lapis);
  band(0.877, 0.574, 0.039, indigo);
  band(0.875, 0.610, 0.020, paleEdge);
  band(0.854, 0.645, 0.068, lapis);
  band(0.850, 0.682, 0.012, paleEdge);

  const marks: number[] = [];
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    for (let arm = 0; arm < 6; arm++) {
      const direction = (arm / 6) * Math.PI * 2;
      const startY = 0.334;
      const endY = startY + Math.sin(direction) * 0.043;
      const endAngle = angle + Math.cos(direction) * 0.048;
      const radius = 0.946 - (endY - startY) * 0.29;
      marks.push(
        Math.sin(angle) * 0.946, startY, Math.cos(angle) * 0.946,
        Math.sin(endAngle) * radius, endY, Math.cos(endAngle) * radius,
      );
    }
  }
  const markGeometry = track(new THREE.BufferGeometry());
  markGeometry.setAttribute("position", new THREE.Float32BufferAttribute(marks, 3));
  group.add(new THREE.LineSegments(markGeometry, track(new THREE.LineBasicMaterial({
    color: "#8bbbdb", transparent: true, opacity: 0.56,
  }))));

  const badge = new THREE.Group();
  const badgeBack = new THREE.Mesh(track(new THREE.CircleGeometry(0.136, 40)), indigo);
  const badgeRim = new THREE.Mesh(track(new THREE.RingGeometry(0.109, 0.119, 40)), gilt);
  badgeRim.position.z = 0.004;
  const star = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const radius = i % 2 ? 0.022 : i % 4 ? 0.047 : 0.071;
    const x = Math.sin(angle) * radius;
    const y = Math.cos(angle) * radius;
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  const stamp = paperCut(resources, star, gilt, 0.003);
  stamp.position.z = 0.006;
  badge.add(badgeBack, badgeRim, stamp);
  badge.position.set(0, 0.329, 0.952);
  badge.rotation.x = -0.26;
  group.add(badge);

  // Each horizontal sheet has its own contour and visible cut edge.
  const snowLayers = [
    { radius: 0.814, y: 0.678, height: 0.059, face: "#6a9ab9", edge: "#426e96" },
    { radius: 0.856, y: 0.736, height: 0.054, face: "#92b7d1", edge: "#608bad" },
    { radius: 0.885, y: 0.789, height: 0.051, face: "#aac9df", edge: "#7aa6c5" },
    { radius: 0.892, y: 0.839, height: 0.052, face: "#bbd8e8", edge: "#8ab1ce" },
    { radius: 0.870, y: 0.890, height: 0.043, face: "#d2e4eb", edge: "#a5c8dd" },
    { radius: 0.834, y: 0.932, height: floorY - 0.932, face: palette.ivory, edge: "#bed5e1" },
  ];
  for (const [index, { radius, y, height, face, edge }] of snowLayers.entries()) {
    const shape = new THREE.Shape();
    for (let step = 0; step < 96; step++) {
      const angle = (step / 96) * Math.PI * 2;
      const r = radius + Math.cos(angle * 3 + index * 0.43) * 0.013
        + Math.sin(angle * 5 + index * 0.56) * 0.009;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      if (step === 0) shape.moveTo(x, z);
      else shape.lineTo(x, z);
    }
    shape.closePath();
    const sheet = paperCut(resources, shape, [track(paperSurface(face)), track(paperSurface(edge))], height);
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.y = y;
    sheet.receiveShadow = index === snowLayers.length - 1;
    group.add(sheet);
  }

  const snowEdge = track(paperSurface("#89b4d1"));
  const banks = [
    { z: -0.58, width: 0.62, peaks: [0.12, 0.47, 0.18, 0.34, 0.12], color: "#427dab" },
    { z: -0.34, width: 0.73, peaks: [0.07, 0.30, 0.10, 0.18, 0.19], color: "#87b6d3" },
  ];
  for (const { z, width, peaks, color } of banks) {
    const [left, first, middle, second, right] = peaks;
    const shape = new THREE.Shape();
    shape.moveTo(-width, -0.02);
    shape.lineTo(-width, left);
    shape.bezierCurveTo(-width * 0.72, first, -width * 0.25, first, 0, middle);
    shape.bezierCurveTo(width * 0.30, second, width * 0.74, second, width, right);
    shape.lineTo(width, -0.02);
    shape.closePath();
    const bank = paperCut(resources, shape, [track(paperSurface(color)), snowEdge], 0.022);
    bank.position.set(0, floorY, z);
    bank.receiveShadow = true;
    group.add(bank);
  }

  const drift = new THREE.Shape();
  drift.moveTo(-0.68, 0.14);
  drift.bezierCurveTo(-0.38, 0.03, -0.29, -0.49, 0.13, -0.62);
  drift.bezierCurveTo(0.28, -0.67, 0.45, -0.51, 0.55, -0.35);
  drift.bezierCurveTo(0.28, -0.48, -0.02, -0.51, -0.33, -0.17);
  drift.bezierCurveTo(-0.45, -0.03, -0.52, 0.08, -0.68, 0.14);
  const curl = paperCut(resources, drift, [track(paperSurface("#d7e6ea")), snowEdge], 0.014);
  curl.rotation.x = -Math.PI / 2;
  curl.position.y = floorY - 0.003;
  group.add(curl);

  const firEdge = track(paperSurface("#5e92ac"));
  const needles = track(new THREE.LineBasicMaterial({ color: "#92bfd2", transparent: true, opacity: 0.6 }));
  const trees = [
    { x: -0.56, z: -0.29, height: 0.61, angle: -0.12, color: "#195578" },
    { x: 0.50, z: -0.39, height: 0.67, angle: 0.08, color: palette.petrol },
    { x: 0.67, z: -0.08, height: 0.44, angle: 0.12, color: "#2a758f" },
    { x: -0.68, z: 0.12, height: 0.39, angle: -0.14, color: "#286b87" },
  ];
  for (const { x, z, height, angle, color } of trees) {
    const tree = fir(resources, track(paperSurface(color)), firEdge, needles);
    tree.position.set(x, floorY - 0.032, z);
    tree.scale.setScalar(height);
    tree.rotation.y = angle * 2;
    group.add(tree);
  }

  const spill = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.31, 1.01)),
    track(new THREE.MeshBasicMaterial({
      map: radialLight(resources, "#ffbe71", 0.67),
      transparent: true, depthWrite: false,
    })),
  );
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, floorY + 0.014, 0.20);
  spill.visible = false;
  group.add(spill);
  const windowLight = new THREE.PointLight("#ffc078", 0, 1.15, 2);
  windowLight.position.set(0, floorY + 0.20, 0.27);
  group.add(windowLight);

  return {
    group, base, glass, dispose: resources.dispose,
    setWindowLight(lit: boolean) {
      spill.visible = lit;
      windowLight.intensity = lit ? 0.28 : 0;
    },
  };
}
