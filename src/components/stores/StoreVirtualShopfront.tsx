import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  Camera,
  Eye,
  Maximize2,
  MessageSquare,
  Minimize2,
  Move3d,
  Phone,
  RotateCw,
  ShoppingCart,
  Store as StoreIcon,
  X,
} from 'lucide-react';
import type {
  ProductDisplayStyle,
  ShelfSlotType,
  Store,
  StoreProduct,
} from '../../types/database';
import { formatPrice } from '../../lib/utils';
import { Button } from '../ui/Button';

interface StoreVirtualShopfrontProps {
  store: Store;
  products: StoreProduct[];
  onAddToCart: (product: StoreProduct) => void;
  onInquireProduct: (product: StoreProduct) => void;
  onOpenLiveChat: () => void;
}

type CameraPresetId =
  | 'walk_in'
  | 'overview'
  | 'window'
  | 'right_shelf'
  | 'left_shelf'
  | 'counter';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  walk_in: {
    label: 'دخول المحل',
    pos: [0, 1.72, 6.4],
    target: [0, 1.55, -2.8],
  },
  overview: {
    label: 'جولة 3D شاملة',
    pos: [2.8, 3.25, 6.6],
    target: [0, 1.45, -1.0],
  },
  window: {
    label: 'فاترينة الواجهة',
    pos: [0, 2.15, 8.6],
    target: [0, 1.9, 3.2],
  },
  right_shelf: {
    label: 'القسم الأيمن',
    pos: [-0.9, 1.85, 0.8],
    target: [4.8, 1.6, -0.5],
  },
  left_shelf: {
    label: 'القسم الأيسر',
    pos: [0.9, 1.85, 0.8],
    target: [-4.8, 1.6, -0.5],
  },
  counter: {
    label: 'الوسط والكاشير',
    pos: [2.1, 1.95, 2.7],
    target: [0, 1.35, -2.6],
  },
};

const SLOT_COORDS: Record<
  ShelfSlotType,
  Array<{ pos: [number, number, number]; rotY: number }>
> = {
  window_display: [
    { pos: [-3.15, 1.32, 3.85], rotY: 0 },
    { pos: [3.15, 1.32, 3.85], rotY: 0 },
  ],
  center_island: [
    { pos: [-0.52, 1.4, 0.65], rotY: 0.28 },
    { pos: [0.52, 1.4, 0.65], rotY: -0.28 },
    { pos: [0, 1.4, 1.12], rotY: 0 },
  ],
  right_lower: [
    { pos: [4.82, 1.58, 1.5], rotY: -Math.PI / 2 },
    { pos: [4.82, 1.58, -0.45], rotY: -Math.PI / 2 },
    { pos: [4.82, 1.58, -2.35], rotY: -Math.PI / 2 },
  ],
  right_upper: [
    { pos: [4.82, 2.86, 1.3], rotY: -Math.PI / 2 },
    { pos: [4.82, 2.86, -0.5], rotY: -Math.PI / 2 },
    { pos: [4.82, 2.86, -2.2], rotY: -Math.PI / 2 },
  ],
  left_lower: [
    { pos: [-4.82, 1.58, 1.5], rotY: Math.PI / 2 },
    { pos: [-4.82, 1.58, -0.45], rotY: Math.PI / 2 },
    { pos: [-4.82, 1.58, -2.35], rotY: Math.PI / 2 },
  ],
  left_upper: [
    { pos: [-4.82, 2.86, 1.3], rotY: Math.PI / 2 },
    { pos: [-4.82, 2.86, -0.5], rotY: Math.PI / 2 },
    { pos: [-4.82, 2.86, -2.2], rotY: Math.PI / 2 },
  ],
};

function createMarbleFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F7F9F6';
  ctx.fillRect(0, 0, 512, 512);

  const step = 128;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const alt = (x / step + y / step) % 2 === 0;
      ctx.fillStyle = alt ? '#FAFBF9' : '#EFF5F0';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      // Subtle marble vein
      ctx.strokeStyle = 'rgba(180,205,188,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 24);
      ctx.quadraticCurveTo(x + 64, y + 72, x + 112, y + 108);
      ctx.stroke();

      ctx.strokeStyle = '#DAE8DE';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAwningTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const stripes = 14;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0D622F' : '#FFFFFF';
    ctx.fillRect(i * sw, 0, sw, 128);
  }
  ctx.fillStyle = '#E9A83A';
  ctx.fillRect(0, 114, 512, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function createSignboardTexture(
  storeName: string,
  subtitle: string,
  logoImg?: HTMLImageElement
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 300;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 300);
  grad.addColorStop(0, '#073D1D');
  grad.addColorStop(0.5, '#0F6B33');
  grad.addColorStop(1, '#1A893F');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 300);

  // Luxury double gold molding frame
  ctx.strokeStyle = '#FFE066';
  ctx.lineWidth = 9;
  ctx.strokeRect(12, 12, 1000, 276);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, 972, 248);

  const hasLogo = Boolean(logoImg && logoImg.complete && logoImg.naturalWidth > 0);
  const textCenterX = hasLogo ? 420 : 512;

  // Draw Real Store Logo Inside Illuminated Rounded Gold Frame on Right Side
  if (hasLogo && logoImg) {
    const lx = 790;
    const ly = 56;
    const ls = 186;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRectPath(ctx, lx - 6, ly - 6, ls + 12, ls + 12, 34);
    ctx.fill();
    ctx.strokeStyle = '#FFE066';
    ctx.lineWidth = 5;
    ctx.stroke();

    drawRoundedRectPath(ctx, lx, ly, ls, ls, 28);
    ctx.clip();
    const scale = Math.max(ls / logoImg.naturalWidth, ls / logoImg.naturalHeight);
    const dw = logoImg.naturalWidth * scale;
    const dh = logoImg.naturalHeight * scale;
    ctx.drawImage(logoImg, lx + (ls - dw) / 2, ly + (ls - dh) / 2, dw, dh);
    ctx.restore();
  }

  // Store Name
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.font = '900 62px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(storeName.slice(0, 28), textCenterX, 118);

  // Golden underline bar
  ctx.fillStyle = '#FFE066';
  ctx.fillRect(textCenterX - 135, 174, 270, 5);

  // Subtitle
  ctx.fillStyle = '#D9FCE3';
  ctx.font = '700 30px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(subtitle.slice(0, 44), textCenterX, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createProductCardTexture(
  title: string,
  priceText: string,
  img?: HTMLImageElement,
  isClothing = false
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 480;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = isClothing ? '#FCFBF8' : '#FFFFFF';
  ctx.fillRect(0, 0, 384, 480);

  // Subtle gold inner border
  ctx.strokeStyle = isClothing ? '#E5C67E' : '#DCECE0';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 374, 470);

  // Photo window
  ctx.fillStyle = '#EAF5EC';
  ctx.fillRect(18, 18, 348, 306);
  if (img && img.complete && img.naturalWidth > 0) {
    const scale = Math.max(348 / img.naturalWidth, 306 / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(18, 18, 348, 306);
    ctx.clip();
    ctx.drawImage(img, 18 + (348 - dw) / 2, 18 + (306 - dh) / 2, dw, dh);
    ctx.restore();
  } else {
    const g = ctx.createLinearGradient(18, 18, 366, 324);
    g.addColorStop(0, isClothing ? '#0E5B2D' : '#147A37');
    g.addColorStop(1, isClothing ? '#2EA93F' : '#25A045');
    ctx.fillStyle = g;
    ctx.fillRect(18, 18, 348, 306);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 38px Tajawal, "Segoe UI", sans-serif';
    ctx.fillText(isClothing ? 'أزياء سقطرى' : 'سوق سقطرى', 192, 170);
  }

  // Hanging emerald price badge
  ctx.fillStyle = '#0D622F';
  ctx.fillRect(26, 338, 332, 54);
  ctx.fillStyle = '#FFE066';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 27px Inter, "Segoe UI", sans-serif';
  ctx.fillText(priceText, 192, 366);

  // Title
  ctx.fillStyle = '#14261E';
  ctx.direction = 'rtl';
  ctx.font = '800 24px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(title.slice(0, 24), 192, 430);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * GENUINE LUXURY THREE.JS WEBGL 3D STOREFRONT & CLOTHING BOUTIQUE SHOWROOM:
 * - Real Store Logo & Name illuminated on BOTH Exterior Fascia & Interior Feature Wall Signboards
 * - Glass Shopfront Windows, Open Boutique Doors & Emerald-Gold Welcome Carpet
 * - Specialized 3D Clothing Boutique Mode (Gold Hanging Racks, 3D Garments on Wire Hangers,
 *   Luxury Boutique Mannequin Stands, Full-Length Illuminated Mirror & Folded Apparel Stacks)
 * - Exact Owner-Assigned 3D Shelf Placement (Window / Center Island / Right / Left / Upper / Lower)
 */
export const StoreVirtualShopfront: React.FC<StoreVirtualShopfrontProps> = ({
  store,
  products,
  onAddToCart,
  onInquireProduct,
  onOpenLiveChat,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('walk_in');
  const [autoRotate, setAutoRotate] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [webglError, setWebglError] = useState(false);

  const isClothingStore = store.business_type === 'clothing';

  const targetPresetRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    lerping: boolean;
  }>({
    pos: new THREE.Vector3(...CAMERA_PRESETS.walk_in.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.walk_in.target),
    lerping: false,
  });
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const displayProducts = useMemo(() => products.slice(0, 14), [products]);

  const applyCameraPreset = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    const p = CAMERA_PRESETS[presetId];
    targetPresetRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
      lerping: true,
    };
    if (presetId !== 'overview' && presetId !== 'walk_in') {
      setAutoRotate(false);
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let ro: ResizeObserver | null = null;
    let rafId = 0;
    let cleanupListeners: (() => void) | null = null;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });

      const width = container.clientWidth || 640;
      const height = container.clientHeight || 440;
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // 1. Bright Sunlit Coastal Sky + Soft Depth Fog
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#D7EEF9');
      scene.fog = new THREE.Fog('#E6F5FA', 16, 34);

      // 2. Camera & 360° Touch/Mouse OrbitControls
      const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 70);
      camera.position.set(...CAMERA_PRESETS.walk_in.pos);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...CAMERA_PRESETS.walk_in.target);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.minPolarAngle = 0.22;
      controls.minDistance = 1.6;
      controls.maxDistance = 12.2;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.42;

      const stopLerp = () => {
        targetPresetRef.current.lerping = false;
      };
      controls.addEventListener('start', stopLerp);

    // 3. Architectural Boutique Lighting
    scene.add(new THREE.HemisphereLight(0xffffff, 0xcbe3d2, 1.1));

    const sunLight = new THREE.DirectionalLight(0xfff8e6, 1.05);
    sunLight.position.set(4.5, 9.5, 7.5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    scene.add(sunLight);

    [
      [-3.3, 3.85, -0.5, 11],
      [3.3, 3.85, -0.5, 11],
      [0, 3.8, 1.2, 9],
      [0, 3.6, -3.5, 10],
    ].forEach(([lx, ly, lz, intensity]) => {
      const pt = new THREE.PointLight(0xffefc2, intensity, 13);
      pt.position.set(lx, ly, lz);
      scene.add(pt);
    });

    // 4. Materials
    const floorMat = new THREE.MeshStandardMaterial({
      map: createMarbleFloorTexture(),
      roughness: 0.2,
      metalness: 0.08,
    });
    const wallMat = new THREE.MeshStandardMaterial({ color: '#FAFBF8', roughness: 0.85 });
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: '#0C582A',
      roughness: 0.42,
      metalness: 0.12,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#BA874F',
      roughness: 0.48,
      metalness: 0.06,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#E9A83A',
      roughness: 0.24,
      metalness: 0.78,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#E0F7FA',
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.1,
    });
    const ledStripMat = new THREE.MeshBasicMaterial({ color: '#FFF4C2' });

    // 5. Floor, Street Sidewalk & Luxury Emerald-Gold Entrance Carpet
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 18), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.02, 7.6),
      new THREE.MeshStandardMaterial({ color: '#0E6630', roughness: 0.92 })
    );
    carpet.position.set(0, 0.012, 2.2);
    carpet.receiveShadow = true;
    scene.add(carpet);

    [-1.08, 1.08].forEach((cx) => {
      const border = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.024, 7.6), goldMat);
      border.position.set(cx, 0.014, 2.2);
      scene.add(border);
    });

    // 6. Walls, Ceiling & Recessed Gold Spotlights
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.2, 4.5, 0.26), emeraldMat);
    backWall.position.set(0, 2.25, -4.6);
    backWall.receiveShadow = true;
    scene.add(backWall);

    [-5.5, 5.5].forEach((xPos) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.5, 9.6), wallMat);
      sideWall.position.set(xPos, 2.25, 0.1);
      sideWall.receiveShadow = true;
      scene.add(sideWall);

      const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.88, 9.5), emeraldMat);
      wainscot.position.set(xPos, 0.44, 0.1);
      scene.add(wainscot);

      const goldLine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 9.5), goldMat);
      goldLine.position.set(xPos, 0.9, 0.1);
      scene.add(goldLine);
    });

    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.26, 9.9),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9 })
    );
    ceiling.position.set(0, 4.5, 0.1);
    scene.add(ceiling);

    [-3.1, 0, 3.1].forEach((lx) => {
      [-2.1, 1.4].forEach((lz) => {
        const fixture = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.14, 16), goldMat);
        fixture.position.set(lx, 4.32, lz);
        scene.add(fixture);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), ledStripMat);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(lx, 4.24, lz);
        scene.add(bulb);
      });
    });

    // 7. TRUE GLASS SHOPFRONT ENTRANCE, WINDOW DISPLAY PLATFORMS & EXTERIOR FASCIA SIGNBOARD
    [-3.15, 3.15].forEach((wx) => {
      // Glass Shopfront Window
      const pane = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.5, 0.08), glassMat);
      pane.position.set(wx, 2.15, 4.78);
      scene.add(pane);

      // Window Gold Frame Bottom & Display Pedestal inside the window
      const sill = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.46, 1.45), emeraldMat);
      sill.position.set(wx, 0.23, 4.05);
      sill.receiveShadow = true;
      scene.add(sill);

      const sillTop = new THREE.Mesh(
        new THREE.BoxGeometry(3.96, 0.08, 1.5),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.18 })
      );
      sillTop.position.set(wx, 0.49, 4.05);
      scene.add(sillTop);
    });

    // Open Glass Entrance Doors with Brass Handles
    [-1.3, 1.3].forEach((dx) => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.1, 0.06), glassMat);
      door.position.set(dx, 1.55, 4.4);
      door.rotation.y = dx < 0 ? 0.55 : -0.55;
      scene.add(door);

      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 10), goldMat);
      handle.position.set(dx + (dx < 0 ? 0.3 : -0.3), 1.45, 4.2);
      scene.add(handle);
    });

    // Front Boutique Striped 3D Awning + Entrance Pillars
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.16, 1.45),
      new THREE.MeshStandardMaterial({ map: createAwningTexture(), roughness: 0.55 })
    );
    awning.position.set(0, 3.92, 5.28);
    awning.rotation.x = 0.26;
    awning.castShadow = true;
    scene.add(awning);

    [-5.35, 5.35].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 4.55, 0.48), emeraldMat);
      pillar.position.set(px, 2.27, 4.82);
      pillar.castShadow = true;
      scene.add(pillar);
    });

    // 8. DUAL GLOWING 3D SIGNBOARDS WITH REAL STORE LOGO & NAME (Interior + Exterior Fascia!)
    const signSubtitle = `${store.region?.name_ar ?? 'جزيرة سقطرى'} • مفتوح الآن لاستقبال الزبائن`;
    const initialSignTex = createSignboardTexture(store.name, signSubtitle);
    const signFaceMat = new THREE.MeshBasicMaterial({ map: initialSignTex });

    // Interior Feature Wall Signboard
    const interiorSign = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.65, 0.14), [
      goldMat,
      goldMat,
      goldMat,
      goldMat,
      signFaceMat,
      emeraldMat,
    ]);
    interiorSign.position.set(0, 3.12, -4.4);
    scene.add(interiorSign);

    // Exterior Fascia Signboard right above the Front Awning
    const exteriorSign = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.35, 0.22), [
      goldMat,
      goldMat,
      goldMat,
      goldMat,
      signFaceMat,
      emeraldMat,
    ]);
    exteriorSign.position.set(0, 4.92, 4.88);
    scene.add(exteriorSign);

    // Load the REAL Store Logo onto BOTH 3D Signboards dynamically!
    if (store.logo_url) {
      const logoImg = new Image();
      logoImg.crossOrigin = 'anonymous';
      logoImg.onload = () => {
        const logoSignTex = createSignboardTexture(store.name, signSubtitle, logoImg);
        signFaceMat.map = logoSignTex;
        signFaceMat.needsUpdate = true;
      };
      logoImg.src = store.logo_url;
    }

    // 9. Luxury Reception / Cashier Counter Desk + POS Screen
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.06, 0.96), emeraldMat);
    counterBase.position.set(0, 0.53, -3.15);
    counterBase.castShadow = true;
    counterBase.receiveShadow = true;
    scene.add(counterBase);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.64, 0.1, 1.1),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.16, metalness: 0.1 })
    );
    counterTop.position.set(0, 1.09, -3.15);
    scene.add(counterTop);

    const counterTrim = new THREE.Mesh(new THREE.BoxGeometry(3.54, 0.07, 1.0), goldMat);
    counterTrim.position.set(0, 0.97, -3.15);
    scene.add(counterTrim);

    // 3D POS Monitor
    const posStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), goldMat);
    posStand.position.set(0.85, 1.25, -3.15);
    scene.add(posStand);
    const posScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.36, 0.05),
      new THREE.MeshStandardMaterial({ color: '#111827', emissive: '#14813B', emissiveIntensity: 0.6 })
    );
    posScreen.position.set(0.85, 1.49, -3.15);
    posScreen.rotation.y = -0.25;
    scene.add(posScreen);

    // 10. Center Luxury Marble Island Pedestal
    const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.32, 0.82, 28), emeraldMat);
    islandBase.position.set(0, 0.41, 0.72);
    islandBase.castShadow = true;
    islandBase.receiveShadow = true;
    scene.add(islandBase);

    const islandTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 1.35, 0.1, 28),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.14, metalness: 0.1 })
    );
    islandTop.position.set(0, 0.87, 0.72);
    scene.add(islandTop);

    const islandRing = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.038, 12, 40), goldMat);
    islandRing.rotation.x = Math.PI / 2;
    islandRing.position.set(0, 0.83, 0.72);
    scene.add(islandRing);

    // 11. Side Wall Fixtures:
    //     - Clothing Stores get Gold Hanging Garment Rails on lower tier + Illuminated Upper Shelf + Full-Length Fitting Mirror!
    //     - General Stores get 2-Tier Illuminated Wood/Glass Display Shelves with LED under-glow strips!
    [-4.92, 4.92].forEach((sx) => {
      // Vertical gold architectural posts
      [-3.1, -0.5, 2.1].forEach((sz) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.3, 0.08), goldMat);
        post.position.set(sx, 1.65, sz);
        scene.add(post);
      });

      // Upper illuminated display shelf (all stores)
      const upperPlank = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 6.2), woodMat);
      upperPlank.position.set(sx, 2.34, -0.5);
      upperPlank.castShadow = true;
      upperPlank.receiveShadow = true;
      scene.add(upperPlank);

      const upperLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 6.0), ledStripMat);
      upperLed.position.set(sx + (sx > 0 ? -0.35 : 0.35), 2.28, -0.5);
      scene.add(upperLed);

      if (isClothingStore) {
        // Real 3D Gold Clothing Hanging Rail on lower tier!
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 6.0, 14), goldMat);
        rail.rotation.x = Math.PI / 2;
        rail.position.set(sx, 2.12, -0.5);
        scene.add(rail);

        // Low marble shoe/folded-clothes plinth underneath the hanging rack
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 6.1), emeraldMat);
        plinth.position.set(sx, 0.12, -0.5);
        scene.add(plinth);
      } else {
        // Lower illuminated display shelf
        const lowerPlank = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 6.2), woodMat);
        lowerPlank.position.set(sx, 1.08, -0.5);
        lowerPlank.castShadow = true;
        lowerPlank.receiveShadow = true;
        scene.add(lowerPlank);

        const lowerLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 6.0), ledStripMat);
        lowerLed.position.set(sx + (sx > 0 ? -0.35 : 0.35), 1.02, -0.5);
        scene.add(lowerLed);
      }
    });

    // Clothing Boutique Extra Touch: Full-Length Illuminated Gold Fitting Mirror + Folded Apparel Stack!
    if (isClothingStore) {
      const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.35, 0.09), goldMat);
      mirrorFrame.position.set(-4.35, 1.25, -4.35);
      mirrorFrame.rotation.y = 0.55;
      scene.add(mirrorFrame);

      const mirrorGlass = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 2.2, 0.11),
        new THREE.MeshStandardMaterial({ color: '#E8F4F8', roughness: 0.05, metalness: 0.92 })
      );
      mirrorGlass.position.set(-4.35, 1.25, -4.35);
      mirrorGlass.rotation.y = 0.55;
      scene.add(mirrorGlass);
    }

    // 12. Potted Socotra Plants
    const addPlant = (px: number, pz: number) => {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.22, 0.55, 16),
        new THREE.MeshStandardMaterial({ color: '#C97B4B', roughness: 0.7 })
      );
      pot.position.set(px, 0.28, pz);
      pot.castShadow = true;
      scene.add(pot);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.85, 10), woodMat);
      trunk.position.set(px, 0.85, pz);
      scene.add(trunk);

      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 16, 12),
        new THREE.MeshStandardMaterial({ color: '#1F963B', roughness: 0.75 })
      );
      crown.scale.set(1.2, 0.65, 1.2);
      crown.position.set(px, 1.38, pz);
      crown.castShadow = true;
      scene.add(crown);
    };
    addPlant(-4.8, 3.9);
    addPlant(4.8, 3.9);
    addPlant(4.3, -3.9);
    if (!isClothingStore) addPlant(-4.3, -3.9);

    // 13. SMART 3D PRODUCT PLACEMENT ENGINE (Honors Owner's Exact `shelf_slot` & `display_style`!)
    const clickableMeshes: THREE.Object3D[] = [];
    const meshToProduct = new Map<THREE.Object3D, StoreProduct>();
    const swayingGarments: THREE.Object3D[] = [];
    const floatingStands: THREE.Object3D[] = [];

    const slotUsage: Record<ShelfSlotType, number> = {
      window_display: 0,
      center_island: 0,
      right_lower: 0,
      right_upper: 0,
      left_lower: 0,
      left_upper: 0,
    };

    const slotOrder: ShelfSlotType[] = [
      'center_island',
      'right_lower',
      'left_lower',
      'window_display',
      'right_upper',
      'left_upper',
    ];

    const pickSlotTransform = (preferred?: ShelfSlotType | null) => {
      if (preferred && SLOT_COORDS[preferred]) {
        const idx = slotUsage[preferred];
        if (idx < SLOT_COORDS[preferred].length) {
          slotUsage[preferred] = idx + 1;
          return { slot: preferred, ...SLOT_COORDS[preferred][idx] };
        }
      }
      for (const fallback of slotOrder) {
        const idx = slotUsage[fallback];
        if (idx < SLOT_COORDS[fallback].length) {
          slotUsage[fallback] = idx + 1;
          return { slot: fallback, ...SLOT_COORDS[fallback][idx] };
        }
      }
      return null;
    };

    const itemsToRender: Array<{
      product: StoreProduct | null;
      title: string;
      priceText: string;
      imgUrl: string | null;
      shelfSlot: ShelfSlotType | null;
      displayStyle: ProductDisplayStyle;
    }> =
      displayProducts.length > 0
        ? displayProducts.map((p) => ({
            product: p,
            title: p.title,
            priceText: formatPrice(p.price, p.currency),
            imgUrl:
              p.images?.find((i) => i.is_cover)?.image_url ||
              p.images?.[0]?.image_url ||
              null,
            shelfSlot: p.shelf_slot ?? null,
            displayStyle: p.display_style ?? 'auto',
          }))
        : [
            {
              product: null,
              title: store.name,
              priceText: 'واجهة المحل الحقيقي',
              imgUrl: store.logo_url || store.cover_url || '/sections/socotra-banner.jpg',
              shelfSlot: 'center_island',
              displayStyle: isClothingStore ? 'mannequin_stand' : 'glass_case',
            },
            {
              product: null,
              title: isClothingStore ? 'أحدث تشكيلة ملابس' : 'منتجات مميزة قريباً',
              priceText: 'سوق سقطرى 3D',
              imgUrl: isClothingStore ? '/sections/fashion.jpg' : '/sections/used.jpg',
              shelfSlot: 'right_lower',
              displayStyle: isClothingStore ? 'clothing_hanger' : 'shelf_box',
            },
            {
              product: null,
              title: isClothingStore ? 'أثواب ومآزر فاخرة' : 'جودة سقطرية أصلية',
              priceText: 'متجر موثق',
              imgUrl: isClothingStore ? '/sections/fashion.jpg' : '/sections/agriculture.jpg',
              shelfSlot: 'left_lower',
              displayStyle: isClothingStore ? 'clothing_hanger' : 'shelf_box',
            },
            {
              product: null,
              title: 'عروض خاصة بالمحل',
              priceText: 'توصيل فوري',
              imgUrl: '/sections/socotra-banner.jpg',
              shelfSlot: 'window_display',
              displayStyle: isClothingStore ? 'mannequin_stand' : 'glass_case',
            },
          ];

    itemsToRender.forEach((item) => {
      const placed = pickSlotTransform(item.shelfSlot);
      if (!placed) return;

      // Determine effective 3D display style (auto chooses hangers/mannequins for clothing stores!)
      let effectiveStyle: Exclude<ProductDisplayStyle, 'auto'> = 'shelf_box';
      if (item.displayStyle && item.displayStyle !== 'auto') {
        effectiveStyle = item.displayStyle;
      } else if (isClothingStore) {
        effectiveStyle =
          placed.slot === 'center_island' || placed.slot === 'window_display'
            ? 'mannequin_stand'
            : 'clothing_hanger';
      } else if (placed.slot === 'center_island' || placed.slot === 'window_display') {
        effectiveStyle = 'glass_case';
      }

      const group = new THREE.Group();
      group.position.set(...placed.pos);
      group.rotation.y = placed.rotY;

      const baseTex = createProductCardTexture(
        item.title,
        item.priceText,
        undefined,
        effectiveStyle === 'clothing_hanger' || effectiveStyle === 'mannequin_stand'
      );
      const frontMat = new THREE.MeshStandardMaterial({
        map: baseTex,
        roughness: 0.34,
        metalness: 0.05,
      });
      const sideMat = new THREE.MeshStandardMaterial({
        color: '#0D622F',
        roughness: 0.42,
        metalness: 0.14,
      });

      let hitTarget: THREE.Mesh;

      if (effectiveStyle === 'clothing_hanger') {
        // REAL 3D HANGING GARMENT ON WIRE HOOK & WOODEN HANGER BAR!
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 16, Math.PI), goldMat);
        hook.position.set(0, 0.56, 0);
        group.add(hook);

        const hangerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10), woodMat);
        hangerBar.rotation.z = Math.PI / 2;
        hangerBar.position.set(0, 0.46, 0);
        group.add(hangerBar);

        // Garment shoulders + hanging apparel body with product texture
        const garment = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.94, 0.11), [
          sideMat,
          sideMat,
          woodMat,
          sideMat,
          frontMat,
          frontMat,
        ]);
        garment.position.set(0, -0.02, 0);
        garment.castShadow = true;
        group.add(garment);
        hitTarget = garment;
        swayingGarments.push(group);
      } else if (effectiveStyle === 'mannequin_stand') {
        // REAL 3D LUXURY BOUTIQUE MANNEQUIN / DISPLAY PEDESTAL!
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.07, 18), goldMat);
        base.position.set(0, -0.46, 0);
        group.add(base);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 12), goldMat);
        pole.position.set(0, -0.25, 0);
        group.add(pole);

        // Sculpted boutique collar neck cap
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 14), goldMat);
        neck.position.set(0, 0.54, 0);
        group.add(neck);

        const torsoCard = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.96, 0.18), [
          goldMat,
          goldMat,
          goldMat,
          goldMat,
          frontMat,
          sideMat,
        ]);
        torsoCard.position.set(0, 0.05, 0);
        torsoCard.castShadow = true;
        group.add(torsoCard);
        hitTarget = torsoCard;
        floatingStands.push(torsoCard);
      } else if (effectiveStyle === 'glass_case') {
        // ILLUMINATED LUXURY GLASS DISPLAY SHOWCASE BOX!
        const innerCard = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.86, 0.14), [
          sideMat,
          sideMat,
          goldMat,
          sideMat,
          frontMat,
          sideMat,
        ]);
        innerCard.castShadow = true;
        group.add(innerCard);

        const glassCase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.98, 0.42), glassMat);
        group.add(glassCase);

        const caseBottom = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.44), goldMat);
        caseBottom.position.set(0, -0.5, 0);
        group.add(caseBottom);
        hitTarget = innerCard;
        floatingStands.push(innerCard);
      } else {
        // CLASSIC 3D SHELF DISPLAY STAND
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.16), [
          sideMat,
          sideMat,
          goldMat,
          sideMat,
          frontMat,
          sideMat,
        ]);
        stand.castShadow = true;
        group.add(stand);
        hitTarget = stand;
      }

      scene.add(group);

      if (item.product) {
        clickableMeshes.push(hitTarget);
        meshToProduct.set(hitTarget, item.product);
      }

      if (item.imgUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const loadedTex = createProductCardTexture(
            item.title,
            item.priceText,
            img,
            effectiveStyle === 'clothing_hanger' || effectiveStyle === 'mannequin_stand'
          );
          frontMat.map = loadedTex;
          frontMat.needsUpdate = true;
        };
        img.src = item.imgUrl;
      }
    });

    // 14. 3D Raycasting (Click/Tap directly on any 3D product!)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

      const activeRenderer = renderer;
      const activeControls = controls;

      const onPointerUp = (e: PointerEvent) => {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
        const rect = activeRenderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const prod = meshToProduct.get(hits[0].object);
          if (prod) setSelectedProduct(prod);
        }
      };

      activeRenderer.domElement.addEventListener('pointerdown', onPointerDown);
      activeRenderer.domElement.addEventListener('pointerup', onPointerUp);

      // 15. Resize Observer
      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || 640;
        const h = container.clientHeight || 440;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        activeRenderer.setSize(w, h);
      };
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(handleResize);
        ro.observe(container);
      }

      // 16. Silky 60fps Animation Loop
      const clock = new THREE.Clock();

      const animate = () => {
        rafId = window.requestAnimationFrame(animate);
        const t = clock.getElapsedTime();

        activeControls.autoRotate =
          autoRotateRef.current && !targetPresetRef.current.lerping;

        if (targetPresetRef.current.lerping) {
          camera.position.lerp(targetPresetRef.current.pos, 0.08);
          activeControls.target.lerp(targetPresetRef.current.target, 0.08);
          if (
            camera.position.distanceTo(targetPresetRef.current.pos) < 0.05 &&
            activeControls.target.distanceTo(targetPresetRef.current.target) < 0.05
          ) {
            targetPresetRef.current.lerping = false;
          }
        }

        // Gentle breeze sway on 3D hanging clothes
        swayingGarments.forEach((g, idx) => {
          g.rotation.z = Math.sin(t * 1.4 + idx * 1.1) * 0.025;
        });

        // Gentle hover glow on hero center displays
        floatingStands.forEach((m, idx) => {
          m.position.y = (idx % 2 === 0 ? 0.04 : 0.02) + Math.sin(t * 2 + idx) * 0.025;
        });

        activeControls.update();
        activeRenderer.render(scene, camera);
      };
      animate();

      cleanupListeners = () => {
        activeControls.removeEventListener('start', stopLerp);
        activeRenderer.domElement.removeEventListener('pointerdown', onPointerDown);
        activeRenderer.domElement.removeEventListener('pointerup', onPointerUp);
      };
    } catch (err) {
      console.error('[StoreVirtualShopfront 3D Error]', err);
      setWebglError(true);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      cleanupListeners?.();
      controls?.dispose();
      renderer?.dispose();
    };
  }, [
    store.id,
    store.name,
    store.business_type,
    store.region?.name_ar,
    store.logo_url,
    store.cover_url,
    isClothingStore,
    displayProducts,
  ]);

  return (
    <section
      className={
        isExpanded
          ? 'fixed inset-0 z-[95] flex flex-col bg-[#082414]'
          : 'mt-6 overflow-hidden rounded-[28px] border-2 border-[#6BC644] bg-white shadow-[0_18px_46px_rgba(12,68,34,0.16)]'
      }
    >
      {/* Top Interactive 3D Boutique Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E5F1E9] bg-gradient-to-l from-[#EEFBF0] via-white to-[#F7FAF7] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="socotra-pill-green flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white">
            <Box className="h-5 w-5 text-[#FFE066]" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-black text-[#0D5229] sm:text-base">
                {isClothingStore
                  ? 'بوتيك الملابس ثلاثي الأبعاد (3D)'
                  : 'المحل الحقيقي ثلاثي الأبعاد (3D)'}
              </h2>
              <span className="rounded-full bg-[#E5FAD2] px-2 py-0.5 font-latin text-[10px] font-black text-[#0D622F]">
                360° WebGL
              </span>
            </div>
            <p className="text-[11px] font-semibold text-[#5E7068]">
              {isClothingStore
                ? 'تجوّل داخل بوتيك الملابس بين الشماعات الذهبية والمانيكان واضغط على أي قطعة لشرائها!'
                : 'اسحب بإصبعك أو الماوس للتجول 360° داخل المحل واضغط على أي منتج على الرفوف!'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition ${
              autoRotate
                ? 'border-[#35A645] bg-[#E5FAD2] text-[#0D5B2B]'
                : 'border-[#D8E8DD] bg-white text-[#5E7068]'
            }`}
          >
            <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
            دوران
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-[#D8E8DD] bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#0D5229] hover:bg-[#EEFAEF]"
          >
            {isExpanded ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                تصغير
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                ملء الشاشة
              </>
            )}
          </button>
        </div>
      </div>

      {/* 6 Camera Tour Stops Bar */}
      <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-[#EBF3ED] bg-[#F7FBF8] px-4 py-2">
        {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((presetKey) => (
          <button
            key={presetKey}
            type="button"
            onClick={() => applyCameraPreset(presetKey)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              activePreset === presetKey
                ? 'socotra-pill-green text-white'
                : 'border border-[#DCECE0] bg-white text-[#162720] hover:border-[#6BC644]'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            {CAMERA_PRESETS[presetKey].label}
          </button>
        ))}
      </div>

      {/* LIVE 3D WEBGL SHOWROOM CANVAS */}
      <div
        className={
          isExpanded
            ? 'relative flex-1 w-full bg-[#D7EEF9]'
            : 'relative h-[400px] w-full bg-[#D7EEF9] sm:h-[490px]'
        }
      >
        {webglError ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <StoreIcon className="mb-3 h-10 w-10 text-[#0D622F]" />
            <p className="text-sm font-black text-[#0D5229]">
              جهازك لا يدعم عرض WebGL ثلاثي الأبعاد حالياً
            </p>
            <p className="mt-1 text-xs text-[#5E7068]">
              يمكنك تصفح جميع منتجات المحل بالأسفل بشكل مباشر.
            </p>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
          />
        )}

        {!selectedProduct && !webglError && (
          <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#072B15]/72 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-md">
            <Move3d className="h-3.5 w-3.5 text-[#FFE066]" />
            <span>اسحب 360° للتجول • اضغط على أي بضاعة للشراء</span>
          </div>
        )}

        {/* Selected 3D Product Quick-Buy HUD Card */}
        {selectedProduct && (
          <div className="absolute inset-x-3 bottom-3 z-20 mx-auto flex max-w-md items-center gap-3 rounded-2xl border-2 border-[#6BC644] bg-white/98 p-3 shadow-2xl backdrop-blur-md">
            <img
              src={
                selectedProduct.images?.find((i) => i.is_cover)?.image_url ||
                selectedProduct.images?.[0]?.image_url ||
                '/sections/socotra-banner.jpg'
              }
              alt={selectedProduct.title}
              className="h-16 w-16 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1 text-right">
              <p className="truncate text-xs font-black text-[#0D5229]">
                {selectedProduct.title}
              </p>
              <p className="mt-0.5 font-latin text-sm font-black text-[#14813B]">
                {formatPrice(selectedProduct.price, selectedProduct.currency)}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onAddToCart(selectedProduct)}
                  className="socotra-pill-green inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black text-white"
                >
                  <ShoppingCart className="h-3 w-3" />
                  أضف للسلة
                </button>
                <button
                  type="button"
                  onClick={() => onInquireProduct(selectedProduct)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D4E9DA] bg-[#F4FAF5] px-2.5 py-1 text-[11px] font-bold text-[#0D5229]"
                >
                  <Eye className="h-3 w-3" />
                  استفسار
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              aria-label="إغلاق"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F1F7F3] text-[#5E7068]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom Live Service Counter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5F1E9] bg-white px-4 py-3 text-xs sm:px-5">
        <span className="font-extrabold text-[#0D5229]">
          🏪 {store.name} •{' '}
          {displayProducts.length > 0
            ? `${displayProducts.length} بضاعة مرتبة على الرفوف والشماعات 3D`
            : 'صالة عرض 3D جاهزة — أضف منتجاتك واختر رف كل منتج من لوحة المحل'}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={onOpenLiveChat}
            icon={<MessageSquare className="h-3.5 w-3.5" />}
          >
            تحدث مع البائع
          </Button>
          {store.phone && (
            <a href={`tel:${store.phone}`}>
              <Button variant="outline" size="sm" icon={<Phone className="h-3.5 w-3.5" />}>
                اتصال
              </Button>
            </a>
          )}
        </div>
      </div>
    </section>
  );
};
