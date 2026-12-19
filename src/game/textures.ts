import * as THREE from 'three';
import { WORLD_SPAN, isPointOnRoad } from './rules';

export interface ProceduralTextures {
  roadMap: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  timberMap: THREE.CanvasTexture;
  roofShingleMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSeeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy || 1));

  // 1. Village ground & cobblestone road composite map (512x512 covering playable 36x36m)
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rctx = roadCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bctx = bumpCanvas.getContext('2d')!;

  const rand = makeSeeded(4219);

  // Base cool winter snow lawn outside roads (contrasts clearly against bright road snow & dark cobblestones)
  rctx.fillStyle = '#bccde0';
  rctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle snow drifts on lawn
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 6 + rand() * 18;
    const bright = 185 + Math.floor(rand() * 24);
    rctx.fillStyle = `rgba(${bright}, ${bright + 12}, ${Math.min(255, bright + 26)}, 0.2)`;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }

  // Paint stone curb border first, then rich dark cobblestone road inside isPointOnRoad
  const step = 2;
  for (let py = 0; py < 512; py += step) {
    for (let px = 0; px < 512; px += step) {
      const wx = ((px + 1) / 512 - 0.5) * WORLD_SPAN;
      const wz = ((py + 1) / 512 - 0.5) * WORLD_SPAN;
      if (isPointOnRoad(wx, wz)) {
        // Rich dark slate cobblestone base for dramatic plowing payoff
        const shade = Math.floor((rand() - 0.5) * 14);
        rctx.fillStyle = `rgb(${38 + shade}, ${44 + shade}, ${54 + shade})`;
        rctx.fillRect(px, py, step, step);
        bctx.fillStyle = `rgb(${115 + shade}, ${115 + shade}, ${115 + shade})`;
        bctx.fillRect(px, py, step, step);
      } else {
        // Check proximity for crisp stone curb edge framing every road
        const nearRoad =
          isPointOnRoad(wx + 0.42, wz) ||
          isPointOnRoad(wx - 0.42, wz) ||
          isPointOnRoad(wx, wz + 0.42) ||
          isPointOnRoad(wx, wz - 0.42);
        if (nearRoad) {
          rctx.fillStyle = '#6d7a8c';
          rctx.fillRect(px, py, step, step);
          bctx.fillStyle = '#e0e0e0';
          bctx.fillRect(px, py, step, step);
        }
      }
    }
  }

  // Overlay crisp cobblestone brick lines strictly inside roads
  rctx.save();
  bctx.save();
  const stoneW = 8;
  const stoneH = 6;
  for (let row = 0; row < 512 / stoneH; row++) {
    const offset = (row % 2) * (stoneW / 2);
    for (let col = -1; col < 512 / stoneW + 1; col++) {
      const sx = col * stoneW + offset;
      const sy = row * stoneH;
      const wx = ((sx + stoneW * 0.5) / 512 - 0.5) * WORLD_SPAN;
      const wz = ((sy + stoneH * 0.5) / 512 - 0.5) * WORLD_SPAN;
      if (!isPointOnRoad(wx, wz)) continue;
      const tone = 46 + Math.floor(rand() * 20);
      const warm = Math.floor(rand() * 9);
      rctx.fillStyle = `rgb(${tone + warm}, ${tone + 5 + Math.floor(warm * 0.4)}, ${tone + 15})`;
      rctx.fillRect(sx + 1, sy + 1, stoneW - 1.5, stoneH - 1.5);
      bctx.fillStyle = `rgb(${155 + Math.floor(rand() * 35)}, ${155 + Math.floor(rand() * 35)}, ${155 + Math.floor(rand() * 35)})`;
      bctx.fillRect(sx + 1, sy + 1, stoneW - 1.5, stoneH - 1.5);
    }
  }
  rctx.restore();
  bctx.restore();

  // Warm painted amber lane dashes along main avenues & outer loop
  rctx.save();
  rctx.strokeStyle = 'rgba(240, 186, 88, 0.9)';
  rctx.lineWidth = 2.6;
  rctx.setLineDash([8, 9]);
  // North-south & East-west main lines (skip plaza center)
  const worldToPx = (w: number) => (w / WORLD_SPAN + 0.5) * 512;
  rctx.beginPath();
  rctx.moveTo(worldToPx(0), worldToPx(-13.8));
  rctx.lineTo(worldToPx(0), worldToPx(-5.5));
  rctx.moveTo(worldToPx(0), worldToPx(5.5));
  rctx.lineTo(worldToPx(0), worldToPx(13.8));
  rctx.moveTo(worldToPx(-13.8), worldToPx(0));
  rctx.lineTo(worldToPx(-5.5), worldToPx(0));
  rctx.moveTo(worldToPx(5.5), worldToPx(0));
  rctx.lineTo(worldToPx(13.8), worldToPx(0));
  rctx.stroke();

  // Outer loop centerline
  rctx.beginPath();
  const loopMin = worldToPx(-11.82);
  const loopMax = worldToPx(11.82);
  rctx.rect(loopMin, loopMin, loopMax - loopMin, loopMax - loopMin);
  rctx.stroke();

  // Central plaza decorative cobblestone ring
  rctx.setLineDash([]);
  rctx.strokeStyle = 'rgba(218, 198, 165, 0.62)';
  rctx.lineWidth = 3;
  rctx.beginPath();
  rctx.arc(256, 256, (3.8 / WORLD_SPAN) * 512, 0, Math.PI * 2);
  rctx.stroke();
  rctx.restore();

  const roadMap = new THREE.CanvasTexture(roadCanvas);
  roadMap.colorSpace = THREE.SRGBColorSpace;
  roadMap.anisotropy = aniso;

  const roadBump = new THREE.CanvasTexture(bumpCanvas);
  roadBump.anisotropy = aniso;

  // 2. Crisp snow micro-relief bump texture
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 256;
  snowCanvas.height = 256;
  const sctx = snowCanvas.getContext('2d')!;
  sctx.fillStyle = '#808080';
  sctx.fillRect(0, 0, 256, 256);
  const srand = makeSeeded(9102);
  for (let i = 0; i < 420; i++) {
    const x = srand() * 256;
    const y = srand() * 256;
    const r = 4 + srand() * 14;
    const v = 105 + Math.floor(srand() * 75);
    const grad = sctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${v},${v},${v},0.45)`);
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(x, y, r, 0, Math.PI * 2);
    sctx.fill();
  }
  const snowBump = new THREE.CanvasTexture(snowCanvas);
  snowBump.wrapS = THREE.RepeatWrapping;
  snowBump.wrapT = THREE.RepeatWrapping;
  snowBump.repeat.set(6, 6);
  snowBump.anisotropy = aniso;

  // 3. Warm alpine timber siding texture
  const timberCanvas = document.createElement('canvas');
  timberCanvas.width = 256;
  timberCanvas.height = 256;
  const tctx = timberCanvas.getContext('2d')!;
  tctx.fillStyle = '#7e5335';
  tctx.fillRect(0, 0, 256, 256);
  const trand = makeSeeded(3377);
  for (let y = 0; y < 256; y += 24) {
    const shade = Math.floor((trand() - 0.5) * 20);
    tctx.fillStyle = `rgb(${128 + shade}, ${84 + Math.floor(shade * 0.7)}, ${52 + Math.floor(shade * 0.5)})`;
    tctx.fillRect(0, y + 1, 256, 22);
    tctx.fillStyle = 'rgba(42, 24, 14, 0.45)';
    tctx.fillRect(0, y, 256, 2);
    for (let g = 0; g < 6; g++) {
      tctx.fillStyle = 'rgba(65, 38, 22, 0.16)';
      tctx.fillRect(0, y + 3 + trand() * 16, 256, 1);
    }
  }
  const timberMap = new THREE.CanvasTexture(timberCanvas);
  timberMap.colorSpace = THREE.SRGBColorSpace;
  timberMap.wrapS = THREE.RepeatWrapping;
  timberMap.wrapT = THREE.RepeatWrapping;
  timberMap.anisotropy = aniso;

  // 4. Slate roof shingle texture
  const roofCanvas = document.createElement('canvas');
  roofCanvas.width = 128;
  roofCanvas.height = 128;
  const rfctx = roofCanvas.getContext('2d')!;
  rfctx.fillStyle = '#475468';
  rfctx.fillRect(0, 0, 128, 128);
  const rrand = makeSeeded(7123);
  for (let y = 0; y < 128; y += 16) {
    const off = ((y / 16) % 2) * 8;
    for (let x = -8; x < 128; x += 16) {
      const s = Math.floor((rrand() - 0.5) * 18);
      rfctx.fillStyle = `rgb(${68 + s}, ${80 + s}, ${98 + s})`;
      rfctx.fillRect(x + off + 1, y + 1, 14, 14);
    }
  }
  const roofShingleMap = new THREE.CanvasTexture(roofCanvas);
  roofShingleMap.colorSpace = THREE.SRGBColorSpace;
  roofShingleMap.wrapS = THREE.RepeatWrapping;
  roofShingleMap.wrapT = THREE.RepeatWrapping;
  roofShingleMap.anisotropy = aniso;

  // 5. Soft radial contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shctx = shadowCanvas.getContext('2d')!;
  const sg = shctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  sg.addColorStop(0, 'rgba(20, 32, 48, 0.55)');
  sg.addColorStop(0.55, 'rgba(24, 38, 56, 0.25)');
  sg.addColorStop(1, 'rgba(24, 38, 56, 0)');
  shctx.fillStyle = sg;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  // 6. Chimney smoke puff texture
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 64;
  smokeCanvas.height = 64;
  const smctx = smokeCanvas.getContext('2d')!;
  const smg = smctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  smg.addColorStop(0, 'rgba(248, 244, 238, 0.72)');
  smg.addColorStop(0.6, 'rgba(232, 236, 244, 0.35)');
  smg.addColorStop(1, 'rgba(232, 236, 244, 0)');
  smctx.fillStyle = smg;
  smctx.fillRect(0, 0, 64, 64);
  const smokePuff = new THREE.CanvasTexture(smokeCanvas);

  return {
    roadMap,
    roadBump,
    snowBump,
    timberMap,
    roofShingleMap,
    contactShadow,
    smokePuff,
    dispose: () => {
      roadMap.dispose();
      roadBump.dispose();
      snowBump.dispose();
      timberMap.dispose();
      roofShingleMap.dispose();
      contactShadow.dispose();
      smokePuff.dispose();
    },
  };
}
