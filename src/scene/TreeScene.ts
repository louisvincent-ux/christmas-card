import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type SceneLayoutMode = 'full' | 'editor-desktop' | 'editor-mobile' | 'viewer-card';

export interface TreeSceneOptions {
  container: HTMLElement;
  onOrnamentClick?: (index: number) => void;
  onContextError?: () => void;
}

interface OrnamentSpec {
  emoji: string;
  baubleColor: string;
  rimColor: string;
}

interface BaubleEntry {
  mesh: THREE.Mesh;
  treePos: THREE.Vector3;
  scatterPos: THREE.Vector3;
  baseScale: number;
  phase: number;
}

interface OrnamentSpriteEntry {
  sprite: THREE.Sprite;
  treePos: THREE.Vector3;
  scatterPos: THREE.Vector3;
  baseScale: number;
  bounce: number;
  phase: number;
  rimColor: string;
}

interface BurstState {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  maxAge: number;
}

const DEFAULT_ORNAMENTS: OrnamentSpec[] = [
  { emoji: '🎁', baubleColor: '#ef4444', rimColor: '#fde68a' },
  { emoji: '🍬', baubleColor: '#f472b6', rimColor: '#fff1f2' },
  { emoji: '🔔', baubleColor: '#f59e0b', rimColor: '#fef3c7' },
  { emoji: '⭐', baubleColor: '#eab308', rimColor: '#fef9c3' },
  { emoji: '🍎', baubleColor: '#dc2626', rimColor: '#fecaca' },
  { emoji: '⛄', baubleColor: '#38bdf8', rimColor: '#e0f2fe' },
];

const BAUBLE_PALETTE: { color: string; emissive: string }[] = [
  { color: '#e11d48', emissive: '#881337' },
  { color: '#fbbf24', emissive: '#92400e' },
  { color: '#fde68a', emissive: '#78350f' },
  { color: '#f8fafc', emissive: '#475569' },
  { color: '#10b981', emissive: '#064e3b' },
];

const TREE_HEIGHT = 7.4;
const TREE_BASE_Y = -3.3;
const TREE_MAX_RADIUS = 2.85;

// Classic emerald & warm-gold palette
const PRIMARY_HEX = '#24c58b';
const SECONDARY_HEX = '#0f766e';
const LIGHT_HEXES = ['#fde68a', '#fbbf24', '#fb7185', '#fef3c7', '#6ee7b7'];
const RIBBON_HEX = '#fcd34d';
const STAR_HEX = '#ffe07d';

function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,255,255,0.88)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createOrnamentTexture(ornament: OrnamentSpec): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2 + 12;
  const r = 82;

  const glow = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 1.45);
  glow.addColorStop(0, `${ornament.rimColor}aa`);
  glow.addColorStop(0.5, `${ornament.baubleColor}44`);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy - r - 18, 12, 0, Math.PI * 2);
  ctx.stroke();

  const capGrad = ctx.createLinearGradient(cx - 22, cy - r - 14, cx + 22, cy - r + 10);
  capGrad.addColorStop(0, '#fef3c7');
  capGrad.addColorStop(0.5, '#f59e0b');
  capGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.roundRect(cx - 22, cy - r - 12, 44, 22, 6);
  ctx.fill();

  const bodyGrad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.32, 10, cx, cy, r);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.28, `${ornament.baubleColor}f2`);
  bodyGrad.addColorStop(0.85, `${ornament.baubleColor}dd`);
  bodyGrad.addColorStop(1, '#0b1020');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ornament.rimColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.76, Math.PI * 1.12, Math.PI * 1.48);
  ctx.stroke();

  ctx.font = '86px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ornament.emoji, cx, cy + 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFivePointStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  const outer = 0.52;
  const inner = 0.22;
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

const TREE_VERTEX_SHADER = `
  attribute vec3 aScatter;
  attribute float aSize;
  attribute float aPhase;
  attribute float aTwinkle;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uProgress;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float ease = p < 0.5
      ? 4.0 * p * p * p
      : 1.0 - pow(-2.0 * p + 2.0, 3.0) / 2.0;

    float swirl = (1.0 - ease) * 3.8 + sin(uTime * 0.12 + aPhase) * 0.04 * (1.0 - ease);
    vec3 mixedPos = mix(aScatter, position, ease);

    float cs = cos(swirl);
    float sn = sin(swirl);
    vec3 pos = vec3(
      mixedPos.x * cs - mixedPos.z * sn,
      mixedPos.y + sin(uTime * 1.1 + aPhase) * (0.04 + 0.14 * (1.0 - ease)),
      mixedPos.x * sn + mixedPos.z * cs
    );

    float breath = 1.0 + sin(uTime * 1.4 + position.y * 0.8) * 0.015 * ease;
    pos.xz *= breath;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.72 + 0.28 * sin(uTime * (1.8 + aTwinkle * 2.6) + aPhase * 5.0);
    float sizeScale = mix(0.85, 1.0, ease) * (0.85 + 0.35 * aTwinkle * twinkle);
    gl_PointSize = aSize * uPixelRatio * sizeScale * (18.0 / max(1.5, -mvPosition.z));

    vColor = aColor * (0.9 + 0.45 * aTwinkle * twinkle);
    vAlpha = mix(0.68, 0.96, ease) * (0.55 + 0.45 * twinkle);
  }
`;

const TREE_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = smoothstep(0.5, 0.04, d);
    float hotspot = exp(-d * d * 24.0);
    vec3 col = vColor * core + vec3(1.0, 0.98, 0.92) * hotspot * 0.55;
    gl_FragColor = vec4(col, core * vAlpha);
  }
`;

export class TreeScene {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private rafId: number | null = null;
  private disposed = false;

  private rootGroup = new THREE.Group();
  private treePoints!: THREE.Points;
  private treeMaterial!: THREE.ShaderMaterial;
  private ribbonPoints!: THREE.Points;
  private ribbonMaterial!: THREE.ShaderMaterial;
  private haloPoints!: THREE.Points;
  private haloMaterial!: THREE.ShaderMaterial;

  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private snowSeeds!: Float32Array;
  private snowMaterial!: THREE.PointsMaterial;

  private starMesh!: THREE.Mesh;
  private starGlow!: THREE.Sprite;
  private glowTexture: THREE.CanvasTexture;

  private baublesGroup = new THREE.Group();
  private baubleGeo!: THREE.SphereGeometry;
  private baubleEntries: BaubleEntry[] = [];
  private ornamentsGroup = new THREE.Group();
  private ornamentEntries: OrnamentSpriteEntry[] = [];
  private activeBursts: BurstState[] = [];

  private raycaster = new THREE.Raycaster();
  private pointerDownPos = { x: 0, y: 0, time: 0 };
  private onOrnamentClick?: (index: number) => void;

  private currentProgress = 1;
  private targetProgress = 1;
  private layoutMode: SceneLayoutMode = 'full';
  private currentTargetOffset = new THREE.Vector3(0, 0.25, 0);
  private desiredTargetOffset = new THREE.Vector3(0, 0.25, 0);
  private desiredCameraZ = 12.2;
  private isMobile = false;

  constructor(options: TreeSceneOptions) {
    this.container = options.container;
    this.onOrnamentClick = options.onOrnamentClick;
    this.isMobile = window.innerWidth < 768;

    this.scene = new THREE.Scene();
    this.glowTexture = createGlowTexture();

    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    this.camera.position.set(0, 1.4, this.isMobile ? 13.8 : 11.8);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isMobile,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      options.onContextError?.();
      throw new Error('WebGL not available');
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 21;
    this.controls.minPolarAngle = Math.PI * 0.22;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.65;
    this.controls.target.copy(this.currentTargetOffset);

    this.scene.add(this.rootGroup);
    this.rootGroup.add(this.baublesGroup);
    this.rootGroup.add(this.ornamentsGroup);

    const ambient = new THREE.AmbientLight(0xffffff, 0.95);
    this.scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xfff4d6, 1.7);
    dirLight.position.set(4, 8, 6);
    this.scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0xfde68a, 0.7);
    rimLight.position.set(-5, 3, -5);
    this.scene.add(rimLight);

    this.buildTreeParticles(dpr);
    this.buildSpiralRibbon(dpr);
    this.buildBaseHalo(dpr);
    this.buildSnowfield();
    this.buildTopStar();
    this.buildBaubles();
    this.buildOrnaments();
    this.updateDesiredFraming();

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.animate();
  }

  private buildTreeParticles(dpr: number): void {
    const count = this.isMobile ? 4200 : 6800;
    const positions = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const twinkles = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const primary = new THREE.Color(PRIMARY_HEX);
    const secondary = new THREE.Color(SECONDARY_HEX);
    const lightColors = LIGHT_HEXES.map((hex) => new THREE.Color(hex));
    const temp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const hFrac = Math.pow(Math.random(), 0.72);
      const y = TREE_BASE_Y + (1 - hFrac) * TREE_HEIGHT;
      const tierWave = 1 + 0.2 * Math.sin(hFrac * Math.PI * 10.5);
      const coneR = Math.pow(hFrac, 0.92) * TREE_MAX_RADIUS * tierWave;
      const isLight = Math.random() < 0.18;

      const radialBias = isLight
        ? 0.88 + Math.random() * 0.2
        : 0.22 + 0.78 * Math.pow(Math.random(), 0.45);
      const r = coneR * radialBias;
      const angle = Math.random() * Math.PI * 2;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = y + (Math.random() - 0.5) * 0.14;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      const sr = 5.2 + Math.random() * 7.8;
      const stheta = Math.random() * Math.PI * 2;
      const sphi = Math.acos(2 * Math.random() - 1);
      scatter[i * 3] = sr * Math.sin(sphi) * Math.cos(stheta);
      scatter[i * 3 + 1] = sr * Math.cos(sphi) * 0.65 + 0.5;
      scatter[i * 3 + 2] = sr * Math.sin(sphi) * Math.sin(stheta);

      sizes[i] = isLight ? 4.2 + Math.random() * 4.2 : 1.9 + Math.random() * 2.5;
      phases[i] = Math.random() * Math.PI * 2;
      twinkles[i] = isLight ? 1.0 : Math.random() * 0.45;

      if (isLight) {
        temp.copy(lightColors[Math.floor(Math.random() * lightColors.length)]);
      } else {
        temp.copy(secondary).lerp(primary, 0.25 + Math.random() * 0.75);
      }
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkles, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.treeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: this.currentProgress },
        uPixelRatio: { value: dpr },
      },
      vertexShader: TREE_VERTEX_SHADER,
      fragmentShader: TREE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.treePoints = new THREE.Points(geometry, this.treeMaterial);
    this.rootGroup.add(this.treePoints);
  }

  private buildSpiralRibbon(dpr: number): void {
    const count = this.isMobile ? 650 : 950;
    const positions = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const twinkles = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const ribbonCol = new THREE.Color(RIBBON_HEX);
    const starCol = new THREE.Color(STAR_HEX);
    const temp = new THREE.Color();

    const turns = 4.6;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const y = TREE_BASE_Y + 0.15 + (1 - t) * (TREE_HEIGHT - 0.35);
      const r =
        Math.pow(t, 0.9) *
        (TREE_MAX_RADIUS + 0.24) *
        (1 + 0.08 * Math.sin(t * Math.PI * 10));
      const theta = t * Math.PI * 2 * turns;

      const jitter = 0.08;
      positions[i * 3] = Math.cos(theta) * r + (Math.random() - 0.5) * jitter;
      positions[i * 3 + 1] = y + (Math.random() - 0.5) * jitter;
      positions[i * 3 + 2] = Math.sin(theta) * r + (Math.random() - 0.5) * jitter;

      const sr = 6.5 + Math.random() * 6.5;
      const sa = theta + Math.random() * 1.5;
      scatter[i * 3] = Math.cos(sa) * sr;
      scatter[i * 3 + 1] = (Math.random() - 0.5) * 9;
      scatter[i * 3 + 2] = Math.sin(sa) * sr;

      sizes[i] = 2.8 + Math.random() * 2.2;
      phases[i] = t * 12.0;
      twinkles[i] = 0.85;

      temp.copy(ribbonCol).lerp(starCol, (i % 5) * 0.08);
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkles, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.ribbonMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: this.currentProgress },
        uPixelRatio: { value: dpr },
      },
      vertexShader: TREE_VERTEX_SHADER,
      fragmentShader: TREE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.ribbonPoints = new THREE.Points(geometry, this.ribbonMaterial);
    this.rootGroup.add(this.ribbonPoints);
  }

  private buildBaseHalo(dpr: number): void {
    const count = this.isMobile ? 280 : 420;
    const positions = new Float32Array(count * 3);
    const scatter = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const twinkles = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const primary = new THREE.Color(PRIMARY_HEX);
    const starCol = new THREE.Color(STAR_HEX);
    const temp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const ringR = 1.6 + Math.random() * 2.6;
      const angle = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(angle) * ringR;
      positions[i * 3 + 1] = TREE_BASE_Y - 0.1 + (Math.random() - 0.5) * 0.18;
      positions[i * 3 + 2] = Math.sin(angle) * ringR;

      const sr = 5 + Math.random() * 9;
      scatter[i * 3] = Math.cos(angle) * sr;
      scatter[i * 3 + 1] = TREE_BASE_Y + (Math.random() - 0.2) * 8;
      scatter[i * 3 + 2] = Math.sin(angle) * sr;

      sizes[i] = 1.8 + Math.random() * 2.4;
      phases[i] = Math.random() * Math.PI * 2;
      twinkles[i] = 0.6;

      temp.copy(primary).lerp(starCol, Math.random() * 0.7);
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkles, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.haloMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: this.currentProgress },
        uPixelRatio: { value: dpr },
      },
      vertexShader: TREE_VERTEX_SHADER,
      fragmentShader: TREE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.haloPoints = new THREE.Points(geometry, this.haloMaterial);
    this.rootGroup.add(this.haloPoints);
  }

  private buildSnowfield(): void {
    const count = this.isMobile ? 420 : 750;
    this.snowPositions = new Float32Array(count * 3);
    this.snowSeeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 26;
      this.snowPositions[i * 3 + 1] = (Math.random() - 0.5) * 18 + 1;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 24;
      this.snowSeeds[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));

    this.snowMaterial = new THREE.PointsMaterial({
      size: 0.16,
      map: this.glowTexture,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: new THREE.Color('#eef7ff'),
    });

    this.snowPoints = new THREE.Points(geo, this.snowMaterial);
    this.scene.add(this.snowPoints);
  }

  private buildTopStar(): void {
    const starGeo = createFivePointStarGeometry();
    const starMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(STAR_HEX),
      emissive: new THREE.Color(RIBBON_HEX),
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.65,
    });
    this.starMesh = new THREE.Mesh(starGeo, starMat);
    this.starMesh.position.set(0, TREE_BASE_Y + TREE_HEIGHT + 0.38, 0);
    this.rootGroup.add(this.starMesh);

    const glowMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: new THREE.Color(STAR_HEX),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starGlow = new THREE.Sprite(glowMat);
    this.starGlow.scale.set(2.8, 2.8, 1);
    this.starGlow.position.copy(this.starMesh.position);
    this.rootGroup.add(this.starGlow);
  }

  private buildBaubles(): void {
    this.baubleGeo = new THREE.SphereGeometry(0.16, 20, 20);
    const total = 18;
    const goldenAngle = 2.399963229728653;

    for (let i = 0; i < total; i++) {
      const palette = BAUBLE_PALETTE[i % BAUBLE_PALETTE.length];
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(palette.color),
        emissive: new THREE.Color(palette.emissive),
        emissiveIntensity: 0.48,
        roughness: 0.18,
        metalness: 0.78,
      });
      const mesh = new THREE.Mesh(this.baubleGeo, mat);

      const hFrac = 0.2 + (i / (total - 1)) * 0.68;
      const y = TREE_BASE_Y + (1 - hFrac) * TREE_HEIGHT;
      const tierWave = 1 + 0.18 * Math.sin(hFrac * Math.PI * 10.5);
      const r = Math.pow(hFrac, 0.92) * TREE_MAX_RADIUS * tierWave * 0.96;
      const angle = i * goldenAngle + 1.2;

      const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const scatterPos = new THREE.Vector3(
        Math.cos(angle) * (5.2 + (i % 4) * 1.1),
        (Math.random() - 0.5) * 7 + 0.5,
        Math.sin(angle) * (5.2 + (i % 4) * 1.1),
      );
      const baseScale = 0.8 + (i % 3) * 0.22;
      mesh.position.copy(treePos);
      mesh.scale.setScalar(baseScale);
      this.baublesGroup.add(mesh);

      this.baubleEntries.push({
        mesh,
        treePos,
        scatterPos,
        baseScale,
        phase: i * 0.7,
      });
    }
  }

  private buildOrnaments(): void {
    const total = DEFAULT_ORNAMENTS.length;
    const goldenAngle = 2.399963229728653;

    DEFAULT_ORNAMENTS.forEach((spec, index) => {
      const tex = createOrnamentTexture(spec);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);

      const hFrac = 0.26 + (index / (total - 1)) * 0.56;
      const y = TREE_BASE_Y + (1 - hFrac) * TREE_HEIGHT;
      const tierWave = 1 + 0.16 * Math.sin(hFrac * Math.PI * 10.5);
      const r = Math.pow(hFrac, 0.92) * TREE_MAX_RADIUS * tierWave + 0.26;
      const angle = index * goldenAngle + 0.55;

      const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const scatterPos = new THREE.Vector3(
        Math.cos(angle) * (5.5 + index * 0.7),
        (index - total / 2) * 1.1 + 0.5,
        Math.sin(angle) * (5.5 + index * 0.7),
      );
      const baseScale = this.isMobile ? 0.84 : 0.76;
      sprite.scale.set(baseScale, baseScale, 1);
      sprite.position.copy(treePos);
      sprite.userData = { ornamentIndex: index };

      this.ornamentsGroup.add(sprite);
      this.ornamentEntries.push({
        sprite,
        treePos,
        scatterPos,
        baseScale,
        bounce: 0,
        phase: index * 1.1,
        rimColor: spec.rimColor,
      });
    });
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: string): void {
    const count = 38;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;

      const speed = 1.2 + Math.random() * 2.6;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed + 0.7;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.24,
      map: this.glowTexture,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.rootGroup.add(points);
    this.activeBursts.push({ points, velocities, age: 0, maxAge: 1.0 });
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 8 || performance.now() - this.pointerDownPos.time > 450) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.ornamentEntries.map((o) => o.sprite),
      false,
    );
    if (hits.length > 0) {
      const idx = hits[0].object.userData.ornamentIndex as number;
      const entry = this.ornamentEntries[idx];
      if (entry) {
        entry.bounce = 0.85;
        this.spawnBurst(entry.sprite.position, entry.rimColor);
        this.onOrnamentClick?.(idx);
      }
    }
  };

  public setAssembled(assembled: boolean, instant = false): void {
    this.targetProgress = assembled ? 1 : 0;
    if (instant) {
      this.currentProgress = this.targetProgress;
      this.treeMaterial.uniforms.uProgress.value = this.currentProgress;
      this.ribbonMaterial.uniforms.uProgress.value = this.currentProgress;
      this.haloMaterial.uniforms.uProgress.value = this.currentProgress;
    }
    this.controls.autoRotateSpeed = assembled ? 0.65 : 0.32;
  }

  public setLayoutMode(mode: SceneLayoutMode): void {
    this.layoutMode = mode;
    this.updateDesiredFraming();
  }

  private updateDesiredFraming(): void {
    const mobile = window.innerWidth < 768;
    this.isMobile = mobile;

    if (this.layoutMode === 'editor-desktop' && !mobile) {
      this.desiredTargetOffset.set(1.9, 0.25, 0);
      this.desiredCameraZ = 12.6;
    } else if (
      this.layoutMode === 'editor-mobile' ||
      (this.layoutMode === 'editor-desktop' && mobile)
    ) {
      this.desiredTargetOffset.set(0, -2.5, 0);
      this.desiredCameraZ = 14.8;
    } else if (this.layoutMode === 'viewer-card') {
      this.desiredTargetOffset.set(0, mobile ? -1.1 : -0.35, 0);
      this.desiredCameraZ = mobile ? 14.2 : 12.4;
    } else {
      this.desiredTargetOffset.set(0, mobile ? 0.15 : 0.3, 0);
      this.desiredCameraZ = mobile ? 13.8 : 11.6;
    }
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.treeMaterial.uniforms.uPixelRatio.value = dpr;
    this.ribbonMaterial.uniforms.uPixelRatio.value = dpr;
    this.haloMaterial.uniforms.uPixelRatio.value = dpr;
    this.updateDesiredFraming();
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    const diff = this.targetProgress - this.currentProgress;
    this.currentProgress +=
      diff * Math.min(1, delta * (this.targetProgress > this.currentProgress ? 2.1 : 2.8));
    if (Math.abs(diff) < 0.001) this.currentProgress = this.targetProgress;

    this.treeMaterial.uniforms.uTime.value = elapsed;
    this.treeMaterial.uniforms.uProgress.value = this.currentProgress;
    this.ribbonMaterial.uniforms.uTime.value = elapsed;
    this.ribbonMaterial.uniforms.uProgress.value = this.currentProgress;
    this.haloMaterial.uniforms.uTime.value = elapsed;
    this.haloMaterial.uniforms.uProgress.value = this.currentProgress;

    const ease = this.currentProgress;
    this.starMesh.rotation.y = elapsed * 0.9;
    this.starMesh.position.y = TREE_BASE_Y + TREE_HEIGHT + 0.38 + (1 - ease) * 2.2;
    const starScale = 0.35 + 0.65 * ease + Math.sin(elapsed * 2.8) * 0.05;
    this.starMesh.scale.setScalar(starScale);
    this.starGlow.position.copy(this.starMesh.position);
    const glowScale = (2.1 + 0.9 * ease) * (0.9 + Math.sin(elapsed * 2.4) * 0.14);
    this.starGlow.scale.set(glowScale, glowScale, 1);

    // Metallic baubles follow morph transition
    for (const b of this.baubleEntries) {
      b.mesh.position.lerpVectors(b.scatterPos, b.treePos, ease);
      b.mesh.position.y += Math.sin(elapsed * 1.6 + b.phase) * 0.03 * ease;
      b.mesh.scale.setScalar(b.baseScale * (0.5 + 0.5 * ease));
    }

    // Classic ornament sprites follow morph + gentle bobbing + tap bounce
    for (const entry of this.ornamentEntries) {
      entry.bounce = Math.max(0, entry.bounce - delta * 2.4);
      entry.sprite.position.lerpVectors(entry.scatterPos, entry.treePos, ease);
      entry.sprite.position.y += Math.sin(elapsed * 1.9 + entry.phase) * 0.065;
      const scale =
        entry.baseScale * (0.7 + 0.3 * ease) * (1 + Math.sin(entry.bounce * Math.PI) * 0.55);
      entry.sprite.scale.set(scale, scale, 1);
      entry.sprite.material.opacity = 0.4 + 0.6 * ease;
    }

    // Sparkle bursts on ornament tap
    for (let i = this.activeBursts.length - 1; i >= 0; i--) {
      const burst = this.activeBursts[i];
      burst.age += delta;
      if (burst.age >= burst.maxAge) {
        this.rootGroup.remove(burst.points);
        burst.points.geometry.dispose();
        (burst.points.material as THREE.Material).dispose();
        this.activeBursts.splice(i, 1);
        continue;
      }
      const posAttr = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let j = 0; j < posAttr.count; j++) {
        posAttr.setXYZ(
          j,
          posAttr.getX(j) + burst.velocities[j * 3] * delta,
          posAttr.getY(j) + burst.velocities[j * 3 + 1] * delta,
          posAttr.getZ(j) + burst.velocities[j * 3 + 2] * delta,
        );
        burst.velocities[j * 3 + 1] -= 3.2 * delta;
      }
      posAttr.needsUpdate = true;
      (burst.points.material as THREE.PointsMaterial).opacity = 1 - burst.age / burst.maxAge;
    }

    const snowAttr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const snowCount = snowAttr.count;
    for (let i = 0; i < snowCount; i++) {
      let y = this.snowPositions[i * 3 + 1] - (0.35 + (i % 5) * 0.08) * delta;
      const x =
        this.snowPositions[i * 3] +
        Math.sin(elapsed * 0.5 + this.snowSeeds[i]) * 0.25 * delta;
      if (y < -8) y = 10;
      this.snowPositions[i * 3] = x;
      this.snowPositions[i * 3 + 1] = y;
      snowAttr.setXYZ(i, x, y, this.snowPositions[i * 3 + 2]);
    }
    snowAttr.needsUpdate = true;

    this.currentTargetOffset.lerp(this.desiredTargetOffset, Math.min(1, delta * 3.5));
    this.controls.target.copy(this.currentTargetOffset);
    const camDir = this.camera.position.clone().sub(this.controls.target);
    if (camDir.lengthSq() > 0.001) {
      const targetLen = THREE.MathUtils.lerp(
        camDir.length(),
        this.desiredCameraZ,
        Math.min(1, delta * 2.2),
      );
      camDir.setLength(targetLen);
      this.camera.position.copy(this.controls.target).add(camDir);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.dispose();

    this.treePoints.geometry.dispose();
    this.treeMaterial.dispose();
    this.ribbonPoints.geometry.dispose();
    this.ribbonMaterial.dispose();
    this.haloPoints.geometry.dispose();
    this.haloMaterial.dispose();
    this.snowPoints.geometry.dispose();
    this.snowMaterial.dispose();
    this.starMesh.geometry.dispose();
    (this.starMesh.material as THREE.Material).dispose();
    this.starGlow.material.dispose();
    this.baubleGeo.dispose();
    for (const b of this.baubleEntries) {
      (b.mesh.material as THREE.Material).dispose();
    }
    for (const entry of this.ornamentEntries) {
      entry.sprite.material.map?.dispose();
      entry.sprite.material.dispose();
    }
    for (const burst of this.activeBursts) {
      burst.points.geometry.dispose();
      (burst.points.material as THREE.Material).dispose();
    }
    this.glowTexture.dispose();

    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
