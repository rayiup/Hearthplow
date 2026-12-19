import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import type { UpgradeState } from './rules';

export interface SnowplowRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bladeGroup: THREE.Group;
  bladeWingL: THREE.Mesh;
  bladeWingR: THREE.Mesh;
  beaconGroup: THREE.Group;
  beaconLightMat: THREE.MeshStandardMaterial;
  turboTanks: THREE.Group;
  saltSpreader: THREE.Group;
  exhaustGlowMat: THREE.MeshStandardMaterial;
  headlightConeL: THREE.Mesh;
  headlightConeR: THREE.Mesh;
  wheels: THREE.Mesh[];
  saltRing: THREE.Mesh;
  applyUpgrades: (u: UpgradeState) => void;
}

export interface VillageRefs {
  chimneyPositions: THREE.Vector3[];
  lanternMats: THREE.MeshStandardMaterial[];
  clockHands: { hour: THREE.Mesh; minute: THREE.Mesh } | null;
}

function addContactShadow(
  parent: THREE.Object3D,
  tex: THREE.CanvasTexture,
  rx: number,
  rz: number,
  opacity = 0.44,
  y = 0.02,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = y;
  parent.add(m);
  return m;
}

export function createSnowplowRig(textures: ProceduralTextures): SnowplowRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  addContactShadow(root, textures.contactShadow, 1.55, 1.95, 0.52, 0.025);

  const enamelRed = new THREE.MeshPhysicalMaterial({
    color: 0xd63d1b,
    roughness: 0.34,
    metalness: 0.16,
    clearcoat: 0.55,
    clearcoatRoughness: 0.25,
  });
  const creamTrim = new THREE.MeshStandardMaterial({
    color: 0xf4ead8,
    roughness: 0.52,
    metalness: 0.05,
  });
  const darkChassis = new THREE.MeshStandardMaterial({
    color: 0x2c333c,
    roughness: 0.72,
    metalness: 0.35,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1f2328,
    roughness: 0.9,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4ad59,
    roughness: 0.28,
    metalness: 0.85,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9aa5b1,
    roughness: 0.32,
    metalness: 0.78,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x2f4358,
    roughness: 0.1,
    metalness: 0.2,
    clearcoat: 0.9,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a34,
    roughness: 0.78,
    metalness: 0.02,
  });
  const exhaustGlowMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    emissive: 0xff8c2b,
    emissiveIntensity: 0,
    roughness: 0.38,
    metalness: 0.72,
  });

  // Lower steel chassis frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.28, 2.38), darkChassis);
  frame.position.set(0, 0.44, -0.05);
  frame.castShadow = true;
  frame.receiveShadow = true;
  bodyGroup.add(frame);

  // Sculpted front hood & nose grille
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.52, 0.96), enamelRed);
  hood.position.set(0, 0.82, 0.62);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyGroup.add(hood);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.32, 0.08), darkChassis);
  grille.position.set(0, 0.78, 1.11);
  bodyGroup.add(grille);

  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.1), brassMat);
    slat.position.set(i * 0.18, 0.78, 1.12);
    bodyGroup.add(slat);
  }

  // Front chrome bumper
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 0.22), steelMat);
  bumper.position.set(0, 0.48, 1.16);
  bumper.castShadow = true;
  bodyGroup.add(bumper);

  // Cabin lower body & cream greenhouse roof
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 1.02), enamelRed);
  cabLower.position.set(0, 0.86, -0.14);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  bodyGroup.add(cabLower);

  const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.58, 0.9), creamTrim);
  cabUpper.position.set(0, 1.4, -0.18);
  cabUpper.castShadow = true;
  cabUpper.receiveShadow = true;
  bodyGroup.add(cabUpper);

  // Roof cap slightly overhanging
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.11, 1.04), enamelRed);
  roofCap.position.set(0, 1.72, -0.17);
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  // Windshield & side cab windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.42, 0.06), glassMat);
  windshield.position.set(0, 1.38, 0.27);
  bodyGroup.add(windshield);

  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.34, 0.06), glassMat);
  rearWin.position.set(0, 1.4, -0.63);
  bodyGroup.add(rearWin);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.36, 0.62), glassMat);
  sideWin.position.set(0, 1.39, -0.18);
  bodyGroup.add(sideWin);

  // Rear flatbed hopper with wooden side rails & warm salt load
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.16, 0.96), darkChassis);
  bedFloor.position.set(0, 0.64, -1.06);
  bedFloor.castShadow = true;
  bodyGroup.add(bedFloor);

  for (const sx of [-0.67, 0.67]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.9), woodMat);
    rail.position.set(sx, 0.88, -1.06);
    rail.castShadow = true;
    bodyGroup.add(rail);
  }
  const backGate = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.36, 0.1), woodMat);
  backGate.position.set(0, 0.88, -1.48);
  backGate.castShadow = true;
  bodyGroup.add(backGate);

  const saltMound = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.24, 0.78),
    new THREE.MeshStandardMaterial({ color: 0xe8d5b8, roughness: 0.88 }),
  );
  saltMound.position.set(0, 0.8, -1.06);
  bodyGroup.add(saltMound);

  // Twin vertical exhaust stacks behind cab
  for (const ex of [-0.72, 0.72]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.98, 10), exhaustGlowMat);
    stack.position.set(ex, 1.24, -0.58);
    stack.castShadow = true;
    bodyGroup.add(stack);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.1, 10), brassMat);
    tip.position.set(ex, 1.75, -0.58);
    bodyGroup.add(tip);
  }

  // Upgradable dual brass Turbo Boiler tanks (hidden until boost lvl >= 1)
  const turboTanks = new THREE.Group();
  for (const tx of [-0.4, 0.4]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.72, 14), brassMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(tx, 1.05, -1.08);
    tank.castShadow = true;
    turboTanks.add(tank);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), enamelRed);
    cap.position.set(tx, 1.05, -1.44);
    turboTanks.add(cap);
  }
  turboTanks.visible = false;
  bodyGroup.add(turboTanks);

  // Upgradable rear Warm Salt Spreader cone
  const saltSpreader = new THREE.Group();
  const spreaderBody = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.14, 0.24, 12), brassMat);
  spreaderBody.position.set(0, 0.56, -1.58);
  saltSpreader.add(spreaderBody);
  saltSpreader.visible = false;
  bodyGroup.add(saltSpreader);

  // Rotating amber roof beacon
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 1.84, -0.1);
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.1, 12), darkChassis);
  beaconGroup.add(beaconBase);
  const beaconLightMat = new THREE.MeshStandardMaterial({
    color: 0xffa62b,
    emissive: 0xff9214,
    emissiveIntensity: 1.5,
    roughness: 0.18,
    metalness: 0.1,
  });
  const beaconDome = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 12), beaconLightMat);
  beaconDome.position.y = 0.12;
  beaconGroup.add(beaconDome);
  bodyGroup.add(beaconGroup);

  // Dual warm headlights & soft ground light cones
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cf,
    emissive: 0xffcf73,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a8,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coneGeo = new THREE.PlaneGeometry(0.95, 2.8);
  coneGeo.rotateX(-Math.PI / 2);

  const headlightConeL = new THREE.Mesh(coneGeo, coneMat);
  headlightConeL.position.set(-0.46, 0.05, 2.65);
  bodyGroup.add(headlightConeL);

  const headlightConeR = new THREE.Mesh(coneGeo, coneMat);
  headlightConeR.position.set(0.46, 0.05, 2.65);
  bodyGroup.add(headlightConeR);

  for (const hx of [-0.46, 0.46]) {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.12, 12), brassMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(hx, 0.78, 1.1);
    bodyGroup.add(housing);

    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.095, 12), lampMat);
    bulb.position.set(hx, 0.78, 1.165);
    bodyGroup.add(bulb);
  }

  // Four chunky rubber wheels with brass hubcaps
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.32, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.35, 10);
  hubGeo.rotateZ(Math.PI / 2);

  const wheelPositions: Array<[number, number, number]> = [
    [-0.78, 0.39, 0.72],
    [0.78, 0.39, 0.72],
    [-0.78, 0.39, -0.82],
    [0.78, 0.39, -0.82],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const w = new THREE.Mesh(wheelGeo, rubberMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, brassMat);
    w.add(hub);
    bodyGroup.add(w);
    wheels.push(w);
  }

  // Hydraulic Curved Front Plow Blade (mounted forward at z = 1.56)
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0.12, 1.48);

  // Push arms connecting bumper to blade
  for (const ax of [-0.42, 0.42]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.56), darkChassis);
    arm.position.set(ax, 0.28, -0.22);
    arm.castShadow = true;
    bladeGroup.add(arm);
  }

  // Curved C-profile extruded steel + brass snowplow blade
  const profile = new THREE.Shape();
  profile.moveTo(0, 0);
  profile.quadraticCurveTo(0.28, 0.26, 0.04, 0.76);
  profile.lineTo(-0.08, 0.76);
  profile.quadraticCurveTo(0.14, 0.28, -0.1, 0);
  profile.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(profile, {
    depth: 2.35,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  bladeGeo.center();
  bladeGeo.rotateY(Math.PI / 2);

  const mainBlade = new THREE.Mesh(bladeGeo, brassMat);
  mainBlade.position.set(0, 0.34, 0.12);
  mainBlade.castShadow = true;
  mainBlade.receiveShadow = true;
  bladeGroup.add(mainBlade);

  // Steel bottom scraper edge
  const scraper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.09, 0.12), steelMat);
  scraper.position.set(0, 0.03, 0.05);
  bladeGroup.add(scraper);

  // Upgradable angled side wings on blade
  const wingGeo = new THREE.BoxGeometry(0.68, 0.66, 0.12);
  const bladeWingL = new THREE.Mesh(wingGeo, enamelRed);
  bladeWingL.position.set(-1.38, 0.34, 0.25);
  bladeWingL.rotation.y = 0.38;
  bladeWingL.castShadow = true;
  bladeWingL.visible = false;
  bladeGroup.add(bladeWingL);

  const bladeWingR = new THREE.Mesh(wingGeo, enamelRed);
  bladeWingR.position.set(1.38, 0.34, 0.25);
  bladeWingR.rotation.y = -0.38;
  bladeWingR.castShadow = true;
  bladeWingR.visible = false;
  bladeGroup.add(bladeWingR);

  // Slight charming angled plow slant
  bladeGroup.rotation.y = 0.08;
  bodyGroup.add(bladeGroup);

  // Diegetic warm salt melt aura ring (visible when salt upgrade >= 1)
  const saltRing = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1.0, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffc66b,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  saltRing.rotation.x = -Math.PI / 2;
  saltRing.position.y = 0.06;
  saltRing.visible = false;
  root.add(saltRing);

  const applyUpgrades = (u: UpgradeState) => {
    const bladeScale = 1 + u.blade * 0.17;
    bladeGroup.scale.set(bladeScale, 1 + u.blade * 0.04, 1);
    bladeWingL.visible = u.blade >= 1;
    bladeWingR.visible = u.blade >= 1;
    turboTanks.visible = u.boost >= 1;
    turboTanks.scale.setScalar(0.9 + u.boost * 0.08);
    saltSpreader.visible = u.salt >= 1;
    exhaustGlowMat.emissiveIntensity = u.engine * 0.24;
    if (u.salt >= 1) {
      saltRing.visible = true;
      saltRing.scale.setScalar(1.55 + u.salt * 0.48);
    } else {
      saltRing.visible = false;
    }
  };

  return {
    root,
    bodyGroup,
    bladeGroup,
    bladeWingL,
    bladeWingR,
    beaconGroup,
    beaconLightMat,
    turboTanks,
    saltSpreader,
    exhaustGlowMat,
    headlightConeL,
    headlightConeR,
    wheels,
    saltRing,
    applyUpgrades,
  };
}

function createWindowMat(intensity = 1.4): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xffdf99,
    emissive: 0xffb347,
    emissiveIntensity: intensity,
    roughness: 0.18,
    metalness: 0.1,
  });
}

function addGabledRoof(
  parent: THREE.Group,
  w: number,
  d: number,
  peakH: number,
  baseY: number,
  roofMat: THREE.Material,
  snowMat: THREE.Material,
): void {
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.56, 0);
  shape.lineTo(w * 0.56, 0);
  shape.lineTo(0, peakH);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d * 1.12,
    bevelEnabled: false,
  });
  geo.center();
  const roof = new THREE.Mesh(geo, roofMat);
  roof.position.y = baseY + peakH * 0.5;
  roof.castShadow = true;
  roof.receiveShadow = true;
  parent.add(roof);

  // Thick cozy snow blanket resting on pitched roof
  const snowShape = new THREE.Shape();
  snowShape.moveTo(-w * 0.58, -0.02);
  snowShape.lineTo(w * 0.58, -0.02);
  snowShape.lineTo(0, peakH + 0.16);
  snowShape.lineTo(0, peakH + 0.34);
  snowShape.lineTo(-w * 0.59, 0.18);
  snowShape.closePath();

  const snowCapL = new THREE.Mesh(
    new THREE.BoxGeometry(Math.hypot(w * 0.57, peakH) + 0.25, 0.22, d * 1.16),
    snowMat,
  );
  const slopeAngle = Math.atan2(peakH, w * 0.56);
  snowCapL.position.set(-w * 0.29, baseY + peakH * 0.52 + 0.12, 0);
  snowCapL.rotation.z = slopeAngle;
  snowCapL.receiveShadow = true;
  snowCapL.castShadow = true;
  parent.add(snowCapL);

  const snowCapR = new THREE.Mesh(
    new THREE.BoxGeometry(Math.hypot(w * 0.57, peakH) + 0.25, 0.22, d * 1.16),
    snowMat,
  );
  snowCapR.position.set(w * 0.29, baseY + peakH * 0.52 + 0.12, 0);
  snowCapR.rotation.z = -slopeAngle;
  snowCapR.receiveShadow = true;
  snowCapR.castShadow = true;
  parent.add(snowCapR);
}

function addCabin(
  parent: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  w: number,
  d: number,
  h: number,
  accentHex: number,
  textures: ProceduralTextures,
  lanternMats: THREE.MeshStandardMaterial[],
  chimneyWorldOut: THREE.Vector3[],
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);

  addContactShadow(g, textures.contactShadow, w * 0.78, d * 0.78, 0.45, 0.02);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6f7782, roughness: 0.88 });
  const timberMat = new THREE.MeshStandardMaterial({ map: textures.timberMap, color: 0xffffff, roughness: 0.76 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ map: textures.roofShingleMap, color: 0xffffff, roughness: 0.7 });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf1f6fc,
    roughness: 0.85,
    bumpMap: textures.snowBump,
    bumpScale: 0.04,
  });
  const winMat = createWindowMat(1.45);
  lanternMats.push(winMat);

  // Stone foundation plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.55, d + 0.24), stoneMat);
  base.position.y = 0.275;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // First story timber wall
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.56, d), timberMat);
  lower.position.y = 0.55 + h * 0.28;
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Second story tinted plaster overhang
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h * 0.48, d + 0.16), plasterMat);
  upper.position.y = 0.55 + h * 0.56 + h * 0.24;
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  addGabledRoof(g, w + 0.2, d + 0.2, 1.55, 0.55 + h, roofMat, snowMat);

  // Warm recessed glowing windows on all visible sides
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3f2d21, roughness: 0.8 });
  const addWin = (wx: number, wy: number, wz: number, wyRot: number) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = wyRot;
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.09), frameMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.6, 0.11), winMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.13), frameMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 0.13), frameMat);
    wg.add(f, pane, crossH, crossV);
    g.add(wg);
  };

  addWin(-w * 0.26, 1.35, d * 0.5 + 0.02, 0);
  addWin(w * 0.26, 1.35, d * 0.5 + 0.02, 0);
  addWin(0, 0.55 + h * 0.78, d * 0.5 + 0.1, 0);
  addWin(-w * 0.26, 1.35, -d * 0.5 - 0.02, Math.PI);
  addWin(w * 0.5 + 0.02, 1.35, 0, Math.PI / 2);
  addWin(-w * 0.5 - 0.02, 1.35, 0, -Math.PI / 2);

  // Front wooden door & porch awning
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.05, 0.1), frameMat);
  door.position.set(0, 1.06, d * 0.5 + 0.04);
  g.add(door);

  // Brick chimney emitting cozy smoke puffs
  const chim = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 1.85, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x8f4e41, roughness: 0.85 }),
  );
  chim.position.set(w * 0.32, 0.55 + h + 0.95, -d * 0.24);
  chim.castShadow = true;
  g.add(chim);

  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.76), stoneMat);
  chimCap.position.set(w * 0.32, 0.55 + h + 1.9, -d * 0.24);
  g.add(chimCap);

  // Register chimney smoke emitter in world space
  g.updateMatrixWorld(true);
  const topLocal = new THREE.Vector3(w * 0.32, 0.55 + h + 2.08, -d * 0.24);
  chimneyWorldOut.push(topLocal.applyMatrix4(g.matrixWorld));

  // Stacked firewood bundle beside cabin
  const logMat = new THREE.MeshStandardMaterial({ color: 0x6d4528, roughness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 7), logMat);
    log.rotation.z = Math.PI / 2;
    log.position.set(-w * 0.5 - 0.22, 0.14 + (i === 2 ? 0.16 : 0), i === 0 ? -0.14 : i === 1 ? 0.12 : -0.02);
    g.add(log);
  }
}

export function createVillageWorld(scene: THREE.Scene, textures: ProceduralTextures): VillageRefs {
  const village = new THREE.Group();
  scene.add(village);

  const chimneyPositions: THREE.Vector3[] = [];
  const lanternMats: THREE.MeshStandardMaterial[] = [];

  const snowGroundMat = new THREE.MeshStandardMaterial({
    color: 0xb7c9de,
    roughness: 0.9,
    metalness: 0.0,
    bumpMap: textures.snowBump,
    bumpScale: 0.05,
  });

  // Expansive outer alpine snow meadow fading smoothly into horizon fog
  const outerGround = new THREE.Mesh(new THREE.CircleGeometry(96, 48), snowGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.03;
  outerGround.receiveShadow = true;
  village.add(outerGround);

  // Playable 36x36m textured cobblestone road & snow lawn slab (slightly raised to avoid Z-fighting)
  const playGround = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.roadMap,
      bumpMap: textures.roadBump,
      bumpScale: 0.04,
      roughness: 0.8,
      metalness: 0.04,
    }),
  );
  playGround.rotation.x = -Math.PI / 2;
  playGround.position.y = 0.0;
  playGround.receiveShadow = true;
  village.add(playGround);

  // Gentle low snow hills encircling the village horizon (natural outdoor perimeter!)
  const hillGeo = new THREE.SphereGeometry(1, 18, 12);
  const hillPositions: Array<[number, number, number, number, number]> = [
    [-28, -28, 18, 7.5, 16],
    [28, -26, 20, 8.5, 18],
    [0, -35, 24, 10.5, 15],
    [-34, 4, 16, 6.2, 20],
    [34, 2, 16, 5.8, 18],
    [-26, 30, 18, 5.0, 16],
    [26, 30, 18, 5.2, 16],
    [0, 36, 22, 5.6, 14],
  ];
  for (const [hx, hz, sx, sy, sz] of hillPositions) {
    const hill = new THREE.Mesh(hillGeo, snowGroundMat);
    hill.position.set(hx, -sy * 0.42, hz);
    hill.scale.set(sx, sy, sz);
    hill.receiveShadow = true;
    village.add(hill);
  }

  // Low timber & snow perimeter rail fences just outside the loop road (visual framing)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x7c5334, roughness: 0.84 });
  const addFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(2, Math.floor(len / 3.2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.18), fenceMat);
      post.position.set(x1 + (x2 - x1) * t, 0.36, z1 + (z2 - z1) * t);
      post.castShadow = true;
      village.add(post);
    }
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const angle = Math.atan2(x2 - x1, z2 - z1);
    for (const ry of [0.28, 0.54]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, len), fenceMat);
      rail.position.set(cx, ry, cz);
      rail.rotation.y = angle;
      village.add(rail);
    }
  };
  const edge = 15.25;
  addFenceSegment(-edge, -edge, edge, -edge);
  addFenceSegment(-edge, edge, edge, edge);
  addFenceSegment(-edge, -edge, -edge, edge);
  addFenceSegment(edge, -edge, edge, edge);

  // NW Landmark Hero: Grand Alpine Lodge & Clocktower (tall silhouette framed at spawn!)
  addCabin(village, -6.2, -6.2, Math.PI * 0.25, 3.8, 3.2, 2.8, 0xeadcc7, textures, lanternMats, chimneyPositions);
  const towerGroup = new THREE.Group();
  towerGroup.position.set(-7.2, 0, -7.2);
  towerGroup.rotation.y = Math.PI * 0.25;
  village.add(towerGroup);
  const towerBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 5.8, 1.75),
    new THREE.MeshStandardMaterial({ map: textures.timberMap, color: 0xffffff, roughness: 0.74 }),
  );
  towerBody.position.y = 2.9;
  towerBody.castShadow = true;
  towerGroup.add(towerBody);
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(1.42, 2.6, 4),
    new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.65 }),
  );
  spire.position.y = 7.1;
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  towerGroup.add(spire);
  const spireSnow = new THREE.Mesh(
    new THREE.ConeGeometry(1.02, 1.5, 4),
    new THREE.MeshStandardMaterial({ color: 0xf1f6fc, roughness: 0.85 }),
  );
  spireSnow.position.y = 7.65;
  spireSnow.rotation.y = Math.PI / 4;
  towerGroup.add(spireSnow);
  // Warm illuminated clock dial on front face
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffc86b, emissiveIntensity: 1.05, roughness: 0.25 }),
  );
  clockFace.position.set(0, 4.95, 0.89);
  towerGroup.add(clockFace);
  const clockRim = new THREE.Mesh(
    new THREE.RingGeometry(0.44, 0.54, 20),
    new THREE.MeshStandardMaterial({ color: 0xd4ad59, roughness: 0.3, metalness: 0.8 }),
  );
  clockRim.position.set(0, 4.95, 0.9);
  towerGroup.add(clockRim);
  const handMat = new THREE.MeshBasicMaterial({ color: 0x26313d });
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.02), handMat);
  hourHand.position.set(0, 4.95, 0.92);
  towerGroup.add(hourHand);
  const minuteHand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.02), handMat);
  minuteHand.position.set(0, 4.95, 0.93);
  towerGroup.add(minuteHand);

  // Remaining three cozy cabins (SE cabin slightly more compact so isometric camera sightline stays wide open)
  addCabin(village, 6.2, -6.2, -Math.PI * 0.25, 3.4, 2.9, 2.4, 0xd89f8b, textures, lanternMats, chimneyPositions);
  addCabin(village, -6.2, 6.2, Math.PI * 0.75, 3.3, 2.8, 2.25, 0x99b8b2, textures, lanternMats, chimneyPositions);
  addCabin(village, 6.8, 6.8, -Math.PI * 0.75, 2.6, 2.3, 1.55, 0xdcc8a2, textures, lanternMats, chimneyPositions);

  // Subtle warm golden light pooling around central plaza fountain
  const plazaGlow = new THREE.PointLight(0xffb966, 2.2, 13, 1.6);
  plazaGlow.position.set(0, 2.8, 0);
  village.add(plazaGlow);

  // Central Plaza Stone Fountain (compact landmark at 0,0)
  const fountain = new THREE.Group();
  village.add(fountain);
  addContactShadow(fountain, textures.contactShadow, 2.2, 2.2, 0.48, 0.02);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7b8594, roughness: 0.8 });
  const basinProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.58, 0),
    new THREE.Vector2(1.68, 0.36),
    new THREE.Vector2(1.52, 0.56),
    new THREE.Vector2(1.36, 0.56),
    new THREE.Vector2(1.3, 0.22),
    new THREE.Vector2(0, 0.22),
  ];
  const basin = new THREE.Mesh(new THREE.LatheGeometry(basinProfile, 24), stoneMat);
  basin.castShadow = true;
  basin.receiveShadow = true;
  fountain.add(basin);

  const iceDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.36, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0x93d1e8,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.9,
    }),
  );
  iceDisc.rotation.x = -Math.PI / 2;
  iceDisc.position.y = 0.42;
  fountain.add(iceDisc);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.38, 12), stoneMat);
  pillar.position.y = 0.86;
  pillar.castShadow = true;
  fountain.add(pillar);

  const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.28, 0.22, 16), stoneMat);
  topBowl.position.y = 1.48;
  topBowl.castShadow = true;
  fountain.add(topBowl);

  const finial = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 1),
    new THREE.MeshStandardMaterial({ color: 0xd9b35b, metalness: 0.85, roughness: 0.24 }),
  );
  finial.position.y = 1.88;
  finial.castShadow = true;
  fountain.add(finial);

  // Cast-iron vintage glowing streetlamps around the village blocks
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.45, metalness: 0.65 });
  const lampGlassMat = createWindowMat(1.8);
  lanternMats.push(lampGlassMat);

  const lampSpots: Array<[number, number]> = [
    [-3.1, -3.1],
    [3.1, -3.1],
    [-3.1, 3.1],
    [3.1, 3.1],
    [-9.1, -3.0],
    [9.1, -3.0],
    [-9.1, 3.0],
    [9.1, 3.0],
    [-3.0, -9.1],
    [3.0, -9.1],
    [-3.0, 9.1],
    [3.0, 9.1],
  ];
  for (const [lx, lz] of lampSpots) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.35, 8), poleMat);
    base.position.y = 0.175;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 2.35, 8), poleMat);
    pole.position.y = 1.35;
    pole.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.32), lampGlassMat);
    head.position.y = 2.66;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.22, 4), poleMat);
    cap.position.y = 2.94;
    cap.rotation.y = Math.PI / 4;
    lamp.add(base, pole, head, cap);
    village.add(lamp);
  }

  // Snow-laden evergreen pine trees via InstancedMesh for silky-smooth frame rate!
  const treeCoords: Array<[number, number, number]> = [];
  // Inner cozy yard pines inside the 4 blocks (well outside road colliders)
  const yardPines: Array<[number, number, number]> = [
    [-4.3, -8.4, 0.86],
    [-8.4, -4.3, 0.78],
    [4.4, -8.3, 0.9],
    [8.3, -4.2, 0.8],
    [-4.2, 8.3, 0.88],
    [-8.4, 4.4, 0.75],
    [4.2, 8.4, 0.92],
    [8.4, 4.4, 0.78],
  ];
  treeCoords.push(...yardPines);

  // Dense alpine forest border ring framing the outdoor world
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 110; i++) {
    const angle = (i / 110) * Math.PI * 2 + (rng() - 0.5) * 0.12;
    const ring = i % 3 === 0 ? 18.2 + rng() * 5 : i % 3 === 1 ? 24.5 + rng() * 8 : 33 + rng() * 14;
    const tx = Math.cos(angle) * ring;
    const tz = Math.sin(angle) * ring;
    // Keep slightly clearer foreground lane directly facing camera so view stays pristine
    if (tz > 14 && tx > 4 && tx < 22) continue;
    treeCoords.push([tx, tz, 0.85 + rng() * 0.78]);
  }

  const count = treeCoords.length;
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e28, roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
  const snowTierMat = new THREE.MeshStandardMaterial({ color: 0xf0f6fc, roughness: 0.86 });

  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 1.35, 7), trunkMat, count);
  const tier1Inst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.48, 2.0, 8), pineMat, count);
  const tier2Inst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.12, 1.78, 8), pineMat, count);
  const tier3Inst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.76, 1.45, 8), pineMat, count);
  const capInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.55, 0.68, 8), snowTierMat, count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const [tx, tz, s] = treeCoords[i];
    const yaw = rng() * Math.PI * 2;
    const tint = 0.8 + rng() * 0.35;
    // Rich deep alpine spruce green so pines pop strongly against bright snow
    color.setRGB(0.09 * tint, 0.26 * tint, 0.19 * tint);

    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(s, s, s);

    dummy.position.set(tx, 0.65 * s, tz);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 1.95 * s, tz);
    dummy.updateMatrix();
    tier1Inst.setMatrixAt(i, dummy.matrix);
    tier1Inst.setColorAt(i, color);

    dummy.position.set(tx, 3.05 * s, tz);
    dummy.updateMatrix();
    tier2Inst.setMatrixAt(i, dummy.matrix);
    tier2Inst.setColorAt(i, color);

    dummy.position.set(tx, 3.98 * s, tz);
    dummy.updateMatrix();
    tier3Inst.setMatrixAt(i, dummy.matrix);
    tier3Inst.setColorAt(i, color);

    dummy.position.set(tx, 4.44 * s, tz);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);
  }

  for (const inst of [trunkInst, tier1Inst, tier2Inst, tier3Inst, capInst]) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = inst === tier1Inst || inst === tier2Inst;
    inst.receiveShadow = true;
    village.add(inst);
  }

  return {
    chimneyPositions,
    lanternMats,
    clockHands: { hour: hourHand, minute: minuteHand },
  };
}

export function createCocoaPickupMesh(): THREE.Group {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xf4c45d, metalness: 0.78, roughness: 0.22, emissive: 0xffaa33, emissiveIntensity: 0.45 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xd94f30, roughness: 0.25, emissive: 0xff7b42, emissiveIntensity: 0.25 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.7 });

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.48, 12), ceramic);
  mug.position.y = 0.55;
  mug.castShadow = true;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 12, Math.PI), brass);
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.3, 0.55, 0);
  const foam = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), cream);
  foam.scale.set(1, 0.45, 1);
  foam.position.y = 0.8;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.04, 8, 24), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.22;

  g.add(mug, handle, foam, ring);
  return g;
}
