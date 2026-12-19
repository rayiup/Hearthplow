import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CELL_SIZE,
  TRUCK_RADIUS,
  UPGRADE_DEFS,
  UPGRADE_ORDER,
  type ComboState,
  type GamePhase,
  type RunSnapshot,
  type SnowGridData,
  type UpgradeId,
  type UpgradeState,
  canAffordUpgrade,
  clearSnowAt,
  createComboState,
  createInitialUpgrades,
  createSnowGrid,
  getClearedPct,
  getDerivedStats,
  getStageDuration,
  getStageName,
  getTargetClearPct,
  getUpgradeCost,
  gridIndexToWorld,
  normalizeAngleDiff,
  registerComboHit,
  resolveArenaCollisions,
  tickCombo,
} from './rules';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import { createCocoaPickupMesh, createSnowplowRig, createVillageWorld, type SnowplowRig, type VillageRefs } from './assets';
import { CozyAudioSynth } from './audio';

export interface HudSnapshot {
  phase: GamePhase;
  stage: number;
  stageName: string;
  clearedPct: number;
  targetPct: number;
  timeRemaining: number;
  coins: number;
  score: number;
  bestScore: number;
  comboMult: number;
  comboStreak: number;
  upgrades: UpgradeState;
  muted: boolean;
  boosting: boolean;
  driftsCleared: number;
  lastUpgradeFlash: UpgradeId | null;
  toastText: string | null;
  runSnapshot: RunSnapshot | null;
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  boostBarRef: { current: HTMLDivElement | null };
  comboBarRef: { current: HTMLDivElement | null };
  comboLabelRef: { current: HTMLDivElement | null };
}

interface SnowParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  rotX: number;
  rotY: number;
  gold: boolean;
}

interface SmokeParticle {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  origin: THREE.Vector3;
  vx: number;
  vz: number;
}

interface PickupItem {
  mesh: THREE.Group;
  x: number;
  z: number;
  phase: number;
  active: boolean;
}

interface SaveData {
  bestScore: number;
  coins: number;
  upgrades: UpgradeState;
  highestStage: number;
}

const SAVE_KEY = 'hearthplow_save_v1';

// Module-scope scratch math helpers (zero GC inside render loop)
const _vec3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SaveData>;
      return {
        bestScore: Number.isFinite(p.bestScore) ? Math.max(0, Math.round(p.bestScore!)) : 0,
        coins: Number.isFinite(p.coins) ? Math.max(0, Math.round(p.coins!)) : 0,
        highestStage: Number.isFinite(p.highestStage) ? Math.max(1, Math.round(p.highestStage!)) : 1,
        upgrades: {
          blade: Math.min(5, Math.max(0, Math.round(p.upgrades?.blade ?? 0))),
          engine: Math.min(5, Math.max(0, Math.round(p.upgrades?.engine ?? 0))),
          boost: Math.min(5, Math.max(0, Math.round(p.upgrades?.boost ?? 0))),
          salt: Math.min(5, Math.max(0, Math.round(p.upgrades?.salt ?? 0))),
        },
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    bestScore: 0,
    coins: 0,
    upgrades: createInitialUpgrades(),
    highestStage: 1,
  };
}

function persistSave(save: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage errors
  }
}

export class HearthplowEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private rig: SnowplowRig;
  private village: VillageRefs;
  private audio = new CozyAudioSynth();
  private isSoftwareGl: boolean;

  private grid: SnowGridData;
  private snowInst: THREE.InstancedMesh | null = null;
  private snowCellSlotMap: Map<number, number> = new Map();
  private snowGeo: THREE.BoxGeometry;
  private snowMat: THREE.MeshStandardMaterial;

  // Pooled particles
  private particlePool: SnowParticle[] = [];
  private particleCursor = 0;
  private snowParticleInst: THREE.InstancedMesh;
  private goldParticleInst: THREE.InstancedMesh;
  private snowfallPoints: THREE.Points;
  private snowfallPositions: Float32Array;
  private smokePool: SmokeParticle[] = [];

  // Pickups
  private pickups: PickupItem[] = [];
  private pickupSpawnTimer = 6.5;

  // State machine
  private phase: GamePhase = 'title';
  private stage = 1;
  private save: SaveData;
  private upgrades: UpgradeState;
  private coins = 0;
  private coinsEarnedRun = 0;
  private score = 0;
  private driftsCleared = 0;
  private timeRemaining = 96;
  private combo: ComboState;
  private runSnapshot: RunSnapshot | null = null;
  private lastUpgradeFlash: UpgradeId | null = null;
  private upgradeFlashTimer = 0;
  private toastText: string | null = null;
  private toastTimer = 0;

  // Truck physics
  private truckX = 0;
  private truckZ = 6.2;
  private truckHeading = Math.PI; // facing -Z toward plaza fountain landmark
  private truckVx = 0;
  private truckVz = 0;
  private truckSpeed = 0;
  private boostFuel = 100;
  private boostActive = false;
  private wasBoosting = false;
  private travelDist = 0;
  private pitchBounce = 0;
  private rollLean = 0;
  private onIce = false;
  private bumpCooldown = 0;
  private saltTickTimer = 0;
  private scrapingTimer = 0;

  // Camera & juice
  private camPos = new THREE.Vector3(17, 17.5, 19);
  private camLook = new THREE.Vector3(0, 1.0, 0);
  private trauma = 0;
  private hitstopTimer = 0;
  private worldTime = 0;

  // Inputs
  private keysHeld: Set<string> = new Set();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchBoost = false;

  // Loop & lifecycle
  private frameId = 0;
  private lastFrameMs = 0;
  private hudSyncTimer = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.save = loadSave();
    this.upgrades = { ...this.save.upgrades };
    this.coins = this.save.coins;
    const stats = getDerivedStats(this.upgrades);
    this.combo = createComboState(stats.comboWindow);
    this.boostFuel = stats.boostCapacity;

    // Renderer configured per Three.js studio PBR guidelines
    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.86;
    renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'game-canvas');
    renderer.domElement.setAttribute('tabindex', '0');
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    // Scene with crisp alpine twilight-morning sky & horizon fog
    const scene = new THREE.Scene();
    const skyColor = 0x9ab6d4;
    scene.background = new THREE.Color(skyColor);
    scene.fog = new THREE.FogExp2(skyColor, 0.0115);
    this.scene = scene;

    // Studio environment map for crisp metallic brass/steel/clearcoat highlights
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();

    // Isometric-feel low-FOV PerspectiveCamera for diorama charm with rich depth
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    const camera = new THREE.PerspectiveCamera(34, aspect, 0.5, 160);
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
    this.camera = camera;

    // Balanced 3-point warm/cool lighting rig (single shadow caster)
    const hemi = new THREE.HemisphereLight(0xaad0f5, 0x2c3c52, 0.65);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffc380, 1.85);
    sun.position.set(20, 24, 15);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 80;
    const d = 22;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x7ca7d9, 0.45);
    rim.position.set(-20, 12, -18);
    scene.add(rim);

    // Procedural textures & village world
    this.textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    this.village = createVillageWorld(scene, this.textures);

    // Shared snow pillow geometry & material (subtle chamfered puff look)
    this.snowGeo = new THREE.BoxGeometry(CELL_SIZE * 1.07, 1, CELL_SIZE * 1.07);
    this.snowGeo.translate(0, 0.5, 0);
    this.snowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.0,
      bumpMap: this.textures.snowBump,
      bumpScale: 0.04,
    });

    // Hero composite snowplow truck
    this.rig = createSnowplowRig(this.textures);
    this.rig.applyUpgrades(this.upgrades);
    this.rig.root.position.set(this.truckX, 0, this.truckZ);
    this.rig.root.rotation.y = this.truckHeading;
    scene.add(this.rig.root);

    // Pooled particle instanced meshes
    const MAX_PARTICLES = 180;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particlePool.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0.2,
        rotX: 0,
        rotY: 0,
        gold: false,
      });
    }

    this.snowParticleInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({ color: 0xf4f8fd, roughness: 0.82 }),
      MAX_PARTICLES,
    );
    this.snowParticleInst.frustumCulled = false;
    scene.add(this.snowParticleInst);

    this.goldParticleInst = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.17, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffc857,
        emissive: 0xffa020,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.65,
      }),
      MAX_PARTICLES,
    );
    this.goldParticleInst.frustumCulled = false;
    scene.add(this.goldParticleInst);

    // Ambient falling snow Points
    const FLAKE_COUNT = 280;
    this.snowfallPositions = new Float32Array(FLAKE_COUNT * 3);
    for (let i = 0; i < FLAKE_COUNT; i++) {
      this.snowfallPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.snowfallPositions[i * 3 + 1] = Math.random() * 18;
      this.snowfallPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(this.snowfallPositions, 3));
    const flakeMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.22,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    this.snowfallPoints = new THREE.Points(flakeGeo, flakeMat);
    scene.add(this.snowfallPoints);

    // Chimney smoke puffs pool
    for (let c = 0; c < this.village.chimneyPositions.length; c++) {
      const origin = this.village.chimneyPositions[c];
      for (let s = 0; s < 4; s++) {
        const mat = new THREE.SpriteMaterial({
          map: this.textures.smokePuff,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.position.copy(origin);
        scene.add(sprite);
        this.smokePool.push({
          sprite,
          life: s * 0.9,
          maxLife: 3.4,
          origin: origin.clone(),
          vx: 0.35 + Math.random() * 0.2,
          vz: -0.25 + Math.random() * 0.2,
        });
      }
    }

    // Build initial snow grid
    this.grid = createSnowGrid(this.stage);
    this.rebuildSnowMesh();

    // Check ?autostart=1 URL param
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.setPhase('playing');
      this.resetRun(1, false);
    } else {
      this.setPhase('title');
    }

    // Pre-warm shaders on GPU only
    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Bind events
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Sync initial HUD & render first frame synchronously so Title Screen is never blank
    this.emitHud(true);
    this.handleResize();
    this.applyCamera();
    this.renderer.render(this.scene, this.camera);

    // Start loop
    this.lastFrameMs = performance.now();
    this.scheduleNext();
  }

  private setPhase(p: GamePhase): void {
    this.phase = p;
    if (p === 'victory' || p === 'timeout') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = p;
    }
    if (p === 'playing') {
      this.keysHeld.clear();
      this.touchBoost = false;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      this.renderer.domElement.focus({ preventScroll: true });
    }
  }

  private rebuildSnowMesh(): void {
    if (this.snowInst) {
      this.scene.remove(this.snowInst);
      this.snowInst.dispose();
      this.snowInst = null;
    }
    this.snowCellSlotMap.clear();

    const count = this.grid.roadIndices.length;
    const inst = new THREE.InstancedMesh(this.snowGeo, this.snowMat, count);
    inst.receiveShadow = true;
    inst.castShadow = false;
    inst.frustumCulled = false;

    for (let slot = 0; slot < count; slot++) {
      const idx = this.grid.roadIndices[slot];
      this.snowCellSlotMap.set(idx, slot);
      this.updateSnowInstance(inst, slot, idx);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.scene.add(inst);
    this.snowInst = inst;
  }

  private updateSnowInstance(inst: THREE.InstancedMesh, slot: number, idx: number): void {
    const d = this.grid.depth[idx];
    const kind = this.grid.kind[idx];
    if (d <= 0.001) {
      _dummy.position.set(0, -10, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      inst.setMatrixAt(slot, _dummy.matrix);
      return;
    }

    const ix = idx % this.grid.size;
    const iz = Math.floor(idx / this.grid.size);
    const { x, z } = gridIndexToWorld(ix, iz);

    const visualH = kind === 'drift' ? 0.24 + d * 0.42 : kind === 'ice' ? 0.07 + d * 0.1 : 0.12 + d * 0.28;
    const xzScale = kind === 'drift' ? 1.07 : 1.0;

    _dummy.position.set(x, 0.01, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(xzScale, visualH, xzScale);
    _dummy.updateMatrix();
    inst.setMatrixAt(slot, _dummy.matrix);

    if (kind === 'drift') {
      _color.setHex(0xfff4df);
    } else if (kind === 'ice') {
      _color.setHex(0x63bddf);
    } else {
      const subtle = 0.9 + Math.min(0.08, d * 0.06);
      _color.setRGB(subtle * 0.97, subtle * 0.985, subtle);
    }
    inst.setColorAt(slot, _color);
  }

  private clearPickups(): void {
    for (const p of this.pickups) {
      this.scene.remove(p.mesh);
    }
    this.pickups = [];
  }

  private spawnPickup(): void {
    if (this.pickups.filter((p) => p.active).length >= 3) return;
    // Choose a random road cell well away from the truck
    for (let attempt = 0; attempt < 16; attempt++) {
      const idx = this.grid.roadIndices[Math.floor(Math.random() * this.grid.roadIndices.length)];
      const ix = idx % this.grid.size;
      const iz = Math.floor(idx / this.grid.size);
      const { x, z } = gridIndexToWorld(ix, iz);
      if (Math.hypot(x - this.truckX, z - this.truckZ) < 6.0) continue;
      const mesh = createCocoaPickupMesh();
      mesh.position.set(x, 0.05, z);
      this.scene.add(mesh);
      this.pickups.push({ mesh, x, z, phase: Math.random() * Math.PI * 2, active: true });
      break;
    }
  }

  public startGame(): void {
    this.audio.unlock();
    this.resetRun(this.stage, true);
    this.setPhase('playing');
    this.emitHud(true);
  }

  public nextStage(): void {
    this.audio.unlock();
    this.stage += 1;
    if (this.stage > this.save.highestStage) {
      this.save.highestStage = this.stage;
      persistSave(this.save);
    }
    this.resetRun(this.stage, true);
    this.setPhase('playing');
    this.emitHud(true);
  }

  public restartStage(): void {
    this.audio.unlock();
    this.resetRun(this.stage, true);
    this.setPhase('playing');
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
      this.keysHeld.clear();
      this.audio.updateLoop(0, false, false, false);
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.setPhase('title');
    this.keysHeld.clear();
    this.audio.updateLoop(0, false, false, false);
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.emitHud(true);
    return muted;
  }

  public setTouchInput(dx: number, dy: number, boost: boolean): void {
    this.touchMoveX = Math.max(-1, Math.min(1, dx));
    this.touchMoveY = Math.max(-1, Math.min(1, dy));
    this.touchBoost = boost;
  }

  public buyUpgrade(id: UpgradeId): boolean {
    this.audio.unlock();
    const lvl = this.upgrades[id];
    if (!canAffordUpgrade(this.coins, id, lvl)) return false;

    const cost = getUpgradeCost(id, lvl);
    this.coins -= cost;
    this.upgrades[id] = lvl + 1;
    this.save.coins = this.coins;
    this.save.upgrades = { ...this.upgrades };
    persistSave(this.save);

    const stats = getDerivedStats(this.upgrades);
    this.boostFuel = Math.min(stats.boostCapacity, this.boostFuel + 30);
    this.rig.applyUpgrades(this.upgrades);
    this.audio.playUpgrade();

    this.lastUpgradeFlash = id;
    this.upgradeFlashTimer = 0.65;
    this.showToast(`${UPGRADE_DEFS[id].label} Lv.${lvl + 1}`);
    this.spawnBurst(this.truckX, 1.1, this.truckZ, 12, true, 5.2);
    this.emitHud(true);
    return true;
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 1.6;
  }

  private resetRun(stageNum: number, keepUpgrades: boolean): void {
    this.stage = stageNum;
    if (!keepUpgrades) {
      this.upgrades = { ...this.save.upgrades };
    }
    this.rig.applyUpgrades(this.upgrades);
    const stats = getDerivedStats(this.upgrades);

    this.grid = createSnowGrid(stageNum);
    this.rebuildSnowMesh();
    this.clearPickups();
    this.pickupSpawnTimer = 5.0;

    this.truckX = 0;
    this.truckZ = 6.2;
    this.truckHeading = Math.PI;
    this.truckVx = 0;
    this.truckVz = 0;
    this.truckSpeed = 0;
    this.boostFuel = stats.boostCapacity;
    this.boostActive = false;
    this.wasBoosting = false;
    this.onIce = false;
    this.trauma = 0;
    this.hitstopTimer = 0;

    this.score = 0;
    this.coinsEarnedRun = 0;
    this.driftsCleared = 0;
    this.timeRemaining = getStageDuration(stageNum);
    this.combo = createComboState(stats.comboWindow);
    this.runSnapshot = null;

    this.rig.root.position.set(this.truckX, 0, this.truckZ);
    this.rig.root.rotation.set(0, this.truckHeading, 0);
    this.spawnPickup();
  }

  private spawnBurst(x: number, y: number, z: number, count: number, gold: boolean, speed: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particlePool[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particlePool.length;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.45;
      p.y = y + Math.random() * 0.2;
      p.z = z + (Math.random() - 0.5) * 0.45;
      p.vx = Math.cos(angle) * spd;
      p.vy = 2.6 + Math.random() * 3.8;
      p.vz = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = gold ? 0.55 + Math.random() * 0.35 : 0.42 + Math.random() * 0.32;
      p.size = gold ? 0.75 + Math.random() * 0.55 : 0.75 + Math.random() * 0.9;
      p.rotX = Math.random() * Math.PI;
      p.rotY = Math.random() * Math.PI;
      p.gold = gold;
    }
  }

  private spawnSnowSpray(
    bladeX: number,
    bladeZ: number,
    dirX: number,
    dirZ: number,
    count: number,
    heavy: boolean,
  ): void {
    const perpX = -dirZ;
    const perpZ = dirX;
    for (let i = 0; i < count; i++) {
      const p = this.particlePool[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particlePool.length;
      const side = Math.random() > 0.38 ? 1 : -1;
      const lateralSpd = side * (2.6 + Math.random() * (heavy ? 5.2 : 3.2));
      const fwdSpd = (0.8 + Math.random() * 2.4) * (heavy ? 1.35 : 1.0);
      p.active = true;
      p.x = bladeX + perpX * (Math.random() - 0.5) * 1.4;
      p.y = 0.22 + Math.random() * 0.2;
      p.z = bladeZ + perpZ * (Math.random() - 0.5) * 1.4;
      p.vx = perpX * lateralSpd + dirX * fwdSpd;
      p.vy = (heavy ? 3.8 : 2.3) + Math.random() * 2.8;
      p.vz = perpZ * lateralSpd + dirZ * fwdSpd;
      p.life = 0;
      p.maxLife = 0.38 + Math.random() * 0.28;
      p.size = heavy ? 0.95 + Math.random() * 0.9 : 0.7 + Math.random() * 0.7;
      p.rotX = Math.random() * Math.PI;
      p.rotY = Math.random() * Math.PI;
      p.gold = false;
    }
  }

  private finishRun(victory: boolean): void {
    const clearedPct = getClearedPct(this.grid);
    if (victory) {
      const timeBonus = Math.round(this.timeRemaining * 18);
      const coinBonus = Math.round(45 + this.stage * 22 + this.timeRemaining * 1.1);
      this.score += timeBonus;
      this.coins += coinBonus;
      this.coinsEarnedRun += coinBonus;
      this.audio.playVictory();
    } else {
      this.audio.playShiftOver();
    }

    if (this.score > this.save.bestScore) {
      this.save.bestScore = this.score;
    }
    this.save.coins = this.coins;
    this.save.upgrades = { ...this.upgrades };
    persistSave(this.save);

    this.runSnapshot = {
      stage: this.stage,
      stageName: getStageName(this.stage),
      score: Math.round(this.score),
      bestScore: Math.round(this.save.bestScore),
      coinsEarned: Math.round(this.coinsEarnedRun),
      totalCoins: Math.round(this.coins),
      clearedPct: Math.round(clearedPct),
      targetPct: getTargetClearPct(this.stage),
      timeRemaining: Math.max(0, this.timeRemaining),
      maxCombo: this.combo.maxMultiplier,
      driftsCleared: this.driftsCleared,
    };

    this.audio.updateLoop(0, false, false, false);
    this.setPhase(victory ? 'victory' : 'timeout');
    this.emitHud(true);
  }

  private stepSimulation(dt: number): void {
    this.worldTime += dt;

    // Animate clocktower hands gently
    if (this.village.clockHands) {
      this.village.clockHands.minute.rotation.z = -this.worldTime * 0.08;
      this.village.clockHands.hour.rotation.z = -this.worldTime * 0.01 - 0.6;
    }

    // Rotate amber roof beacon & gentle pulse
    this.rig.beaconGroup.rotation.y += dt * 4.2;
    this.rig.beaconLightMat.emissiveIntensity = 1.25 + Math.sin(this.worldTime * 8) * 0.45;

    // Ambient falling snow & chimney smoke always animate in title + playing
    this.updateSnowfall(dt);
    this.updateSmoke(dt);
    this.updateParticles(dt);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastText = null;
        this.emitHud(true);
      }
    }
    if (this.upgradeFlashTimer > 0) {
      this.upgradeFlashTimer -= dt;
      if (this.upgradeFlashTimer <= 0) {
        this.lastUpgradeFlash = null;
        this.emitHud(true);
      }
    }

    // Decaying trauma shake always ticks in real dt
    this.trauma = Math.max(0, this.trauma - dt * 2.2);

    if (this.phase === 'title') {
      // Serene live-world camera orbit framing the alpine lodge landmark + snowplow
      const angle = Math.PI * 0.26 + Math.sin(this.worldTime * 0.14) * 0.32;
      const dist = 24.5;
      _camDesired.set(Math.cos(angle) * dist, 18.8, Math.sin(angle) * dist);
      _camTarget.set(-2.2, 1.2, 0.4);
      const damp = 1 - Math.exp(-3.2 * dt);
      this.camPos.lerp(_camDesired, damp);
      this.camLook.lerp(_camTarget, damp);
      this.applyCamera();
      return;
    }

    if (this.phase !== 'playing') {
      this.applyCamera();
      return;
    }

    // Hitstop pauses gameplay physics briefly on heavy drift bursts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.applyCamera();
      return;
    }

    const stats = getDerivedStats(this.upgrades);

    // Shift countdown
    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.finishRun(false);
      return;
    }

    // Screen-aligned isometric input vector
    let ix = this.touchMoveX;
    let iy = this.touchMoveY;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iy += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iy -= 1;

    // Camera is at (+X, +Y, +Z), so screen-up maps to (-1, -1) and screen-right maps to (+1, -1)
    let moveX = ix * 0.7071 - iy * 0.7071;
    let moveZ = -ix * 0.7071 - iy * 0.7071;
    const moveMag = Math.hypot(moveX, moveZ);
    const hasInput = moveMag > 0.08;
    if (hasInput) {
      moveX /= moveMag;
      moveZ /= moveMag;
    }

    // Boost logic
    const wantsBoost = this.touchBoost || this.keysHeld.has('Space') || this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight');
    this.boostActive = wantsBoost && hasInput && this.boostFuel > 4;
    if (this.boostActive) {
      if (!this.wasBoosting) {
        this.audio.playBoostWhoosh();
      }
      this.boostFuel = Math.max(0, this.boostFuel - 38 * dt);
    } else {
      this.boostFuel = Math.min(stats.boostCapacity, this.boostFuel + stats.boostRecharge * dt);
    }
    this.wasBoosting = this.boostActive;

    // Truck directional steering & cozy arcade grip physics
    const topSpeed = stats.maxSpeed * (this.boostActive ? stats.boostSpeedMult : 1.0);
    if (hasInput) {
      const targetHeading = Math.atan2(moveX, moveZ);
      const diff = normalizeAngleDiff(targetHeading, this.truckHeading);
      const turnStep = stats.turnRate * (this.onIce ? 0.55 : 1.0) * dt;
      this.truckHeading += Math.max(-turnStep, Math.min(turnStep, diff));

      const align = Math.max(0.28, Math.cos(diff));
      const accelForce = stats.accel * (this.boostActive ? 1.45 : 1.0) * align;
      this.truckVx += Math.sin(this.truckHeading) * accelForce * dt;
      this.truckVz += Math.cos(this.truckHeading) * accelForce * dt;
      this.rollLean = THREE.MathUtils.damp(this.rollLean, Math.max(-0.14, Math.min(0.14, diff * 0.25)), 10, dt);
    } else {
      this.rollLean = THREE.MathUtils.damp(this.rollLean, 0, 8, dt);
    }

    // Friction (lower on icy patches for playful sliding!)
    const drag = this.onIce ? Math.exp(-1.7 * dt) : Math.exp(-5.4 * dt);
    this.truckVx *= drag;
    this.truckVz *= drag;

    const spd = Math.hypot(this.truckVx, this.truckVz);
    if (spd > topSpeed) {
      this.truckVx = (this.truckVx / spd) * topSpeed;
      this.truckVz = (this.truckVz / spd) * topSpeed;
      this.truckSpeed = topSpeed;
    } else {
      this.truckSpeed = spd;
    }

    // Move & resolve village collider boundaries cleanly
    const prevX = this.truckX;
    const prevZ = this.truckZ;
    this.truckX += this.truckVx * dt;
    this.truckZ += this.truckVz * dt;

    const col = resolveArenaCollisions(this.truckX, this.truckZ, TRUCK_RADIUS);
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    if (col.collided) {
      this.truckX = col.x;
      this.truckZ = col.z;
      this.truckVx *= 0.45;
      this.truckVz *= 0.45;
      if (this.truckSpeed > 3.2 && this.bumpCooldown <= 0) {
        this.bumpCooldown = 0.28;
        this.trauma = Math.min(1, this.trauma + 0.34);
        this.pitchBounce = 0.14;
        this.audio.playBump();
      }
    }

    const moved = Math.hypot(this.truckX - prevX, this.truckZ - prevZ);
    this.travelDist += moved;

    // Snowplow blade world position
    const dirX = Math.sin(this.truckHeading);
    const dirZ = Math.cos(this.truckHeading);
    const bladeX = this.truckX + dirX * 1.56;
    const bladeZ = this.truckZ + dirZ * 1.56;

    // Active snow clearing sweep
    const clearPower = (this.boostActive ? 14 : 9.5 + this.upgrades.engine * 2.2) * dt;
    const clearRes = clearSnowAt(
      this.grid,
      bladeX,
      bladeZ,
      stats.plowWidth,
      dirX,
      dirZ,
      clearPower,
      this.combo,
      stats.comboWindow,
      stats.coinMultiplier,
    );

    // Passive Warm Salt melt aura around truck when upgraded
    if (stats.saltRadius > 0) {
      this.saltTickTimer += dt;
      if (this.saltTickTimer >= 0.14) {
        this.saltTickTimer = 0;
        const saltRes = clearSnowAt(
          this.grid,
          this.truckX,
          this.truckZ,
          stats.saltRadius * 0.65,
          dirX,
          dirZ,
          0.95,
          this.combo,
          stats.comboWindow,
          stats.coinMultiplier,
        );
        if (saltRes.clearedIndices.length > 0) {
          clearRes.clearedIndices.push(...saltRes.clearedIndices);
          clearRes.coinsGained += saltRes.coinsGained;
          clearRes.scoreGained += saltRes.scoreGained;
          if (saltRes.comboLeveledUp) {
            clearRes.comboLeveledUp = true;
            clearRes.newMultiplier = saltRes.newMultiplier;
          }
        }
      }
    }

    this.onIce = clearRes.iceTouched;
    if (clearRes.hitDrift && !this.boostActive) {
      // Gentle tactile resistance when plowing deep drifts
      this.truckVx *= Math.exp(-3.8 * dt);
      this.truckVz *= Math.exp(-3.8 * dt);
    }

    if (clearRes.clearedIndices.length > 0) {
      this.scrapingTimer = 0.16;
      this.coins += clearRes.coinsGained;
      this.coinsEarnedRun += clearRes.coinsGained;
      this.score += clearRes.scoreGained;
      this.driftsCleared += clearRes.driftsCleared;

      if (this.snowInst) {
        for (const idx of clearRes.clearedIndices) {
          const slot = this.snowCellSlotMap.get(idx);
          if (slot !== undefined) {
            this.updateSnowInstance(this.snowInst, slot, idx);
          }
        }
        this.snowInst.instanceMatrix.needsUpdate = true;
      }

      if (clearRes.driftsCleared > 0) {
        // Big satisfying drift burst + brief hitstop + shake!
        this.hitstopTimer = 0.036;
        this.trauma = Math.min(1, this.trauma + 0.42);
        this.pitchBounce = -0.12;
        this.audio.playDriftBurst();
        this.spawnSnowSpray(bladeX, bladeZ, dirX, dirZ, 12, true);
        this.spawnBurst(bladeX, 0.45, bladeZ, 6, true, 4.6);
      } else {
        this.audio.playSnowPop(this.combo.multiplier);
        this.spawnSnowSpray(bladeX, bladeZ, dirX, dirZ, Math.min(8, 2 + clearRes.clearedIndices.length), this.boostActive);
      }

      if (clearRes.comboLeveledUp) {
        this.audio.playComboLevelUp(clearRes.newMultiplier);
        this.spawnBurst(this.truckX, 1.4, this.truckZ, 8, true, 4.2);
      }

      // Check Victory target reached!
      const clearedPct = getClearedPct(this.grid);
      if (clearedPct >= getTargetClearPct(this.stage)) {
        this.finishRun(true);
        return;
      }
    } else {
      this.scrapingTimer = Math.max(0, this.scrapingTimer - dt);
    }

    // Tick combo timer
    tickCombo(this.combo, dt);

    // Pickups (Golden Cocoa extends combo + gives instant coins + time!)
    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer <= 0) {
      this.pickupSpawnTimer = 9.5;
      this.spawnPickup();
    }
    for (const p of this.pickups) {
      if (!p.active) continue;
      p.phase += dt * 2.8;
      p.mesh.position.y = 0.08 + Math.sin(p.phase) * 0.14;
      p.mesh.rotation.y += dt * 1.6;
      if (Math.hypot(p.x - this.truckX, p.z - this.truckZ) < 1.95) {
        p.active = false;
        this.scene.remove(p.mesh);
        const bonusCoins = Math.round(22 * stats.coinMultiplier);
        this.coins += bonusCoins;
        this.coinsEarnedRun += bonusCoins;
        this.score += 120 * this.combo.multiplier;
        this.timeRemaining += 5;
        registerComboHit(this.combo, stats.comboWindow, 4);
        this.audio.playPickup();
        this.spawnBurst(p.x, 0.7, p.z, 14, true, 5.0);
        this.showToast(`+${bonusCoins} Coins · +5s`);
        this.emitHud(true);
      }
    }

    // Update truck visual transform & suspension squash/bounce
    this.pitchBounce = THREE.MathUtils.damp(this.pitchBounce, 0, 10, dt);
    this.rig.root.position.set(this.truckX, 0, this.truckZ);
    this.rig.root.rotation.y = this.truckHeading;
    const chugBob = Math.sin(this.travelDist * 2.4) * Math.min(0.04, this.truckSpeed * 0.005);
    this.rig.bodyGroup.position.y = chugBob;
    this.rig.bodyGroup.rotation.x = this.pitchBounce - (this.boostActive ? 0.05 : 0);
    this.rig.bodyGroup.rotation.z = this.rollLean;
    for (const w of this.rig.wheels) {
      w.rotation.x += moved * 2.2;
    }

    // Update audio engine loop
    this.audio.updateLoop(
      Math.min(1, this.truckSpeed / Math.max(1, stats.maxSpeed)),
      this.scrapingTimer > 0 && this.truckSpeed > 0.6,
      this.boostActive,
      true,
    );

    // Smoothly track truck in elevated cozy isometric framing (keeps sightlines completely clear!)
    _camDesired.set(this.truckX + 13.5, 21.5, this.truckZ + 16.0);
    _camTarget.set(this.truckX * 0.9, 0.35, this.truckZ * 0.9);
    const camDamp = 1 - Math.exp(-5.0 * dt);
    this.camPos.lerp(_camDesired, camDamp);
    this.camLook.lerp(_camTarget, camDamp);
    this.applyCamera();

    // Update fast HUD DOM refs directly (no React re-render overhead!)
    if (this.callbacks.boostBarRef.current) {
      const ratio = Math.max(0, Math.min(1, this.boostFuel / stats.boostCapacity));
      this.callbacks.boostBarRef.current.style.transform = `scaleX(${ratio.toFixed(3)})`;
    }
    if (this.callbacks.comboBarRef.current) {
      const ratio = this.combo.window > 0 ? Math.max(0, Math.min(1, this.combo.timer / this.combo.window)) : 0;
      this.callbacks.comboBarRef.current.style.transform = `scaleX(${ratio.toFixed(3)})`;
    }

    // Push discrete React snapshot at <= 8 Hz
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.125) {
      this.hudSyncTimer = 0;
      this.emitHud(false);
    }
  }

  private applyCamera(): void {
    const shake = this.trauma * this.trauma;
    const sx = shake > 0.001 ? (Math.random() - 0.5) * shake * 0.65 : 0;
    const sy = shake > 0.001 ? (Math.random() - 0.5) * shake * 0.55 : 0;
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
  }

  private updateSnowfall(dt: number): void {
    const arr = this.snowfallPositions;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += Math.sin(this.worldTime * 0.7 + i) * 0.4 * dt;
      arr[i + 1] -= (1.45 + (i % 5) * 0.18) * dt;
      arr[i + 2] += Math.cos(this.worldTime * 0.5 + i * 0.5) * 0.35 * dt;
      if (arr[i + 1] < 0) {
        arr[i + 1] = 17 + Math.random() * 2;
        arr[i] = (Math.random() - 0.5) * 42;
        arr[i + 2] = (Math.random() - 0.5) * 42;
      }
    }
    this.snowfallPoints.geometry.attributes.position.needsUpdate = true;
  }

  private updateSmoke(dt: number): void {
    for (const s of this.smokePool) {
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.life = 0;
      }
      const t = s.life / s.maxLife;
      s.sprite.position.set(
        s.origin.x + s.vx * s.life + Math.sin(this.worldTime + s.origin.x) * 0.18 * t,
        s.origin.y + t * 3.1,
        s.origin.z + s.vz * s.life,
      );
      const scale = 0.55 + t * 1.65;
      s.sprite.scale.set(scale, scale, 1);
      (s.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(t * Math.PI) * 0.48;
    }
  }

  private updateParticles(dt: number): void {
    let snowCount = 0;
    let goldCount = 0;
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy -= 12.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.25;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      p.rotX += dt * 4.5;
      p.rotY += dt * 3.8;
      const t = 1 - p.life / p.maxLife;
      const sc = p.size * t;

      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rotX, p.rotY, 0);
      _dummy.scale.setScalar(Math.max(0.01, sc));
      _dummy.updateMatrix();
      if (p.gold) {
        this.goldParticleInst.setMatrixAt(goldCount++, _dummy.matrix);
      } else {
        this.snowParticleInst.setMatrixAt(snowCount++, _dummy.matrix);
      }
    }
    this.snowParticleInst.count = snowCount;
    this.snowParticleInst.instanceMatrix.needsUpdate = true;
    this.goldParticleInst.count = goldCount;
    this.goldParticleInst.instanceMatrix.needsUpdate = true;
  }

  private emitHud(force: boolean): void {
    if (!force && this.disposed) return;
    this.callbacks.onHudUpdate({
      phase: this.phase,
      stage: this.stage,
      stageName: getStageName(this.stage),
      clearedPct: Math.round(getClearedPct(this.grid)),
      targetPct: getTargetClearPct(this.stage),
      timeRemaining: this.timeRemaining,
      coins: Math.round(this.coins),
      score: Math.round(this.score),
      bestScore: Math.round(Math.max(this.save.bestScore, this.score)),
      comboMult: this.combo.multiplier,
      comboStreak: this.combo.streak,
      upgrades: { ...this.upgrades },
      muted: this.audio.isMuted(),
      boosting: this.boostActive,
      driftsCleared: this.driftsCleared,
      lastUpgradeFlash: this.lastUpgradeFlash,
      toastText: this.toastText,
      runSnapshot: this.runSnapshot,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNext(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNext();
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (!e.repeat) {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        this.togglePause();
        return;
      }
      if (e.code === 'KeyM') {
        this.toggleMute();
        return;
      }
      if (e.code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
        this.restartStage();
        return;
      }
      if (e.code === 'Enter' && (this.phase === 'victory' || this.phase === 'timeout')) {
        if (this.phase === 'victory') this.nextStage();
        else this.restartStage();
        return;
      }

      // Live upgrade purchase hotkeys 1-4
      const upgradeIdx = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      if (upgradeIdx !== -1 && (this.phase === 'playing' || this.phase === 'victory')) {
        const uid = UPGRADE_ORDER[upgradeIdx];
        if (uid) this.buyUpgrade(uid);
      }
    }

    this.keysHeld.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onBlur = (): void => {
    this.keysHeld.clear();
    this.touchBoost = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    this.resizeObserver.disconnect();
    this.audio.dispose();
    this.textures.dispose();
    this.snowGeo.dispose();
    this.snowMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

// Re-export unused helper reference prevention
export { _vec3 };
