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
  UserCheck,
  X,
} from 'lucide-react';
import type {
  ProductDisplayStyle,
  ShelfSlotType,
  Store,
  StoreProduct,
} from '../../types/database';
import {
  resolveStoreShowroom3D,
  type DecorThemeSpec,
} from '../../lib/showroom3d';
import { formatPrice } from '../../lib/utils';
import { Button } from '../ui/Button';
import { InStoreLiveChatPanel } from './InStoreLiveChatPanel';

interface StoreVirtualShopfrontProps {
  store: Store;
  products: StoreProduct[];
  onAddToCart: (product: StoreProduct) => void;
  onInquireProduct: (product: StoreProduct) => void;
  onInspectProduct?: (product: StoreProduct) => void;
  onOpenLiveChat: () => void;
}

type CameraPresetId =
  | 'walk_in'
  | 'overview'
  | 'window'
  | 'right_shelf'
  | 'left_shelf'
  | 'owner_chat';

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

function createFloorTexture(decor: DecorThemeSpec, repeatScale: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = decor.floorPrimary;
  ctx.fillRect(0, 0, 512, 512);

  if (decor.floorStyle === 'parquet') {
    const plankW = 128;
    const plankH = 32;
    for (let y = 0; y < 512; y += plankH) {
      const offset = ((y / plankH) % 2) * (plankW / 2);
      for (let x = -plankW; x < 512 + plankW; x += plankW) {
        const alt = ((x + y) / 32) % 2 === 0;
        ctx.fillStyle = alt ? decor.floorPrimary : decor.floorSecondary;
        ctx.fillRect(x + offset + 1, y + 1, plankW - 2, plankH - 2);
        ctx.strokeStyle = 'rgba(130, 95, 55, 0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + offset + 1, y + 1, plankW - 2, plankH - 2);
      }
    }
  } else if (decor.floorStyle === 'tech_tile') {
    const step = 128;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const alt = (x / step + y / step) % 2 === 0;
        ctx.fillStyle = alt ? decor.floorPrimary : decor.floorSecondary;
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
  } else {
    const step = 128;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const alt = (x / step + y / step) % 2 === 0;
        ctx.fillStyle = alt ? decor.floorPrimary : decor.floorSecondary;
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        ctx.strokeStyle = 'rgba(160,190,170,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 14, y + 22);
        ctx.quadraticCurveTo(x + 64, y + 72, x + 110, y + 108);
        ctx.stroke();

        ctx.strokeStyle = '#DCE8DF';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatScale, repeatScale);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAwningTexture(decor: DecorThemeSpec): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const stripes = 14;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? decor.awningPrimary : '#FFFFFF';
    ctx.fillRect(i * sw, 0, sw, 128);
  }
  ctx.fillStyle = decor.awningAccent;
  ctx.fillRect(0, 114, 512, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignboardTexture(
  storeName: string,
  subtitle: string,
  decor: DecorThemeSpec,
  logoImg?: HTMLImageElement
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 300;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 300);
  grad.addColorStop(0, decor.signGradStart);
  grad.addColorStop(0.5, decor.signGradMid);
  grad.addColorStop(1, decor.signGradEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 300);

  ctx.strokeStyle = decor.accentColor;
  ctx.lineWidth = 9;
  ctx.strokeRect(12, 12, 1000, 276);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, 972, 248);

  const hasLogo = Boolean(logoImg && logoImg.complete && logoImg.naturalWidth > 0);
  const textCenterX = hasLogo ? 420 : 512;

  if (hasLogo && logoImg) {
    const lx = 790;
    const ly = 56;
    const ls = 186;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRectPath(ctx, lx - 6, ly - 6, ls + 12, ls + 12, 34);
    ctx.fill();
    ctx.strokeStyle = decor.accentColor;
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

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.font = '900 60px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(storeName.slice(0, 28), textCenterX, 118);

  ctx.fillStyle = decor.accentColor;
  ctx.fillRect(textCenterX - 135, 174, 270, 5);

  ctx.fillStyle = '#EBFBF0';
  ctx.font = '700 28px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(subtitle.slice(0, 44), textCenterX, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOwnerPortraitTexture(
  ownerName: string,
  accentColor: string,
  img?: HTMLImageElement
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 384, 384);

  // Outer golden ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(192, 192, 184, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();

  // Inner portrait circle
  ctx.beginPath();
  ctx.arc(192, 192, 170, 0, Math.PI * 2);
  ctx.fillStyle = '#0D5229';
  ctx.fill();
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    const scale = Math.max(340 / img.naturalWidth, 340 / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, 192 - dw / 2, 192 - dh / 2, dw, dh);
  } else {
    const g = ctx.createLinearGradient(0, 0, 384, 384);
    g.addColorStop(0, '#0C582A');
    g.addColorStop(1, '#229A45');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 384, 384);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 118px Tajawal, "Segoe UI", sans-serif';
    ctx.fillText((ownerName || 'س').trim().charAt(0), 192, 192);
  }
  ctx.restore();

  // Live green online dot badge on corner
  ctx.beginPath();
  ctx.arc(326, 316, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(326, 316, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#22C55E';
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSpeechBubbleTexture(
  ownerName: string,
  accentColor: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 190;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 640, 190);

  // White rounded speech bubble
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRectPath(ctx, 14, 14, 612, 134, 42);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Little downward pointer triangle
  ctx.beginPath();
  ctx.moveTo(295, 146);
  ctx.lineTo(345, 146);
  ctx.lineTo(320, 180);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0D5229';
  ctx.font = '900 32px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(`💬 تحدث مع ${ownerName.slice(0, 18)}`, 320, 62);

  ctx.fillStyle = '#15803D';
  ctx.font = '700 24px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText('اضغط هنا للدردشة المباشرة داخل المحل', 320, 112);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createProductCardTexture(
  title: string,
  priceText: string,
  decor: DecorThemeSpec,
  img?: HTMLImageElement,
  isClothing = false
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 480;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = isClothing ? '#FCFBF8' : '#FFFFFF';
  ctx.fillRect(0, 0, 384, 480);

  ctx.strokeStyle = isClothing ? decor.accentColor : '#DCECE0';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 374, 470);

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
    g.addColorStop(0, decor.signGradStart);
    g.addColorStop(1, decor.signGradEnd);
    ctx.fillStyle = g;
    ctx.fillRect(18, 18, 348, 306);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 36px Tajawal, "Segoe UI", sans-serif';
    ctx.fillText(isClothing ? 'أزياء سقطرى' : 'سوق سقطرى', 192, 170);
  }

  ctx.fillStyle = decor.awningPrimary;
  ctx.fillRect(26, 338, 332, 54);
  ctx.fillStyle = '#FFE066';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 27px Inter, "Segoe UI", sans-serif';
  ctx.fillText(priceText, 192, 366);

  ctx.fillStyle = '#14261E';
  ctx.direction = 'rtl';
  ctx.font = '800 24px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(title.slice(0, 24), 192, 430);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * GENUINE LUXURY THREE.JS WEBGL 3D STOREFRONT & MULTI-DECOR SHOWROOM:
 * - Admin-controlled Store Size (`compact` / `large` / `mega`)
 * - Admin-controlled Shelf Tiers (`2..4`) & Bays per Wall (`3..6`)
 * - 6 Distinct Interior Decor Themes based on store type (`clothing_boutique`, `electronics_tech`,
 *   `grocery_market`, `socotra_luxury`, `furniture_showroom`, `real_estate_office`)
 * - Real 3D Interactive Shop Owner Avatar behind the counter with real photo + speech bubble
 *   -> clicking opens real-time In-Store Live Chat right inside the 3D Showroom!
 */
export const StoreVirtualShopfront: React.FC<StoreVirtualShopfrontProps> = ({
  store,
  products,
  onAddToCart,
  onInquireProduct,
  onInspectProduct,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('walk_in');
  const [autoRotate, setAutoRotate] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [chatOpenInsideShop, setChatOpenInsideShop] = useState(false);
  const [chatContextProduct, setChatContextProduct] = useState<StoreProduct | null>(null);
  const [webglError, setWebglError] = useState(false);

  const showroom = useMemo(() => resolveStoreShowroom3D(store), [store]);
  const { config, sizeSpec, decor, ownerAvatarUrl, ownerDisplayName, ownerGreeting, totalShelfCapacity } =
    showroom;

  const isClothingDecor = decor.id === 'clothing_boutique';
  const isTechDecor = decor.id === 'electronics_tech';
  const isGroceryDecor = decor.id === 'grocery_market';
  const isOfficeDecor = decor.id === 'real_estate_office';

  const cameraPresets = useMemo<
    Record<
      CameraPresetId,
      { label: string; pos: [number, number, number]; target: [number, number, number] }
    >
  >(() => {
    const hw = sizeSpec.halfW;
    const dh = sizeSpec.depthHalf;
    return {
      walk_in: {
        label: 'دخول المحل',
        pos: [0, 1.78, dh + 1.9],
        target: [0, 1.55, -dh * 0.6],
      },
      overview: {
        label: 'جولة 3D شاملة',
        pos: [hw * 0.52, sizeSpec.ceilingH * 0.72, dh + 2.2],
        target: [0, 1.5, -0.6],
      },
      window: {
        label: 'فاترينة الواجهة',
        pos: [0, 2.25, dh + 4.2],
        target: [0, 2.0, dh * 0.65],
      },
      right_shelf: {
        label: 'الأرفف اليمنى',
        pos: [-hw * 0.16, 1.95, dh * 0.2],
        target: [hw - 0.6, 1.75, -0.4],
      },
      left_shelf: {
        label: 'الأرفف اليسرى',
        pos: [hw * 0.16, 1.95, dh * 0.2],
        target: [-hw + 0.6, 1.75, -0.4],
      },
      owner_chat: {
        label: 'البائع والكاشير',
        pos: [0.35, 1.88, -dh + 4.0],
        target: [-0.25, 1.68, -dh + 1.0],
      },
    };
  }, [sizeSpec]);

  const targetPresetRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    lerping: boolean;
  }>({
    pos: new THREE.Vector3(...cameraPresets.walk_in.pos),
    target: new THREE.Vector3(...cameraPresets.walk_in.target),
    lerping: false,
  });
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const displayProducts = useMemo(
    () => products.slice(0, Math.min(totalShelfCapacity, sizeSpec.maxProducts)),
    [products, totalShelfCapacity, sizeSpec.maxProducts]
  );

  const applyCameraPreset = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    const p = cameraPresets[presetId];
    targetPresetRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
      lerping: true,
    };
    if (presetId !== 'overview' && presetId !== 'walk_in') {
      setAutoRotate(false);
    }
  };

  const openShopkeeperChat = (prod?: StoreProduct | null) => {
    setSelectedProduct(null);
    setChatContextProduct(prod ?? null);
    setChatOpenInsideShop(true);
    applyCameraPreset('owner_chat');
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
      renderer.toneMappingExposure = 1.14;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const hw = sizeSpec.halfW;
      const dh = sizeSpec.depthHalf;
      const ch = sizeSpec.ceilingH;
      const roomW = hw * 2;
      const roomD = dh * 2;

      // 1. Sky & Depth Fog
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(decor.skyColor);
      scene.fog = new THREE.Fog(decor.skyColor, roomD * 1.9, roomD * 4.2);

      // 2. Camera & OrbitControls
      const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 95);
      camera.position.set(...cameraPresets.walk_in.pos);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...cameraPresets.walk_in.target);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.minPolarAngle = 0.2;
      controls.minDistance = 1.6;
      controls.maxDistance = Math.max(13, roomD * 1.6);
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.38;

      const stopLerp = () => {
        targetPresetRef.current.lerping = false;
      };
      controls.addEventListener('start', stopLerp);

      // 3. Architectural Lighting tailored to Decor & Size
      scene.add(new THREE.HemisphereLight(0xffffff, 0xcbe3d2, isTechDecor ? 0.95 : 1.15));

      const sunLight = new THREE.DirectionalLight(0xfff8e8, 1.05);
      sunLight.position.set(hw * 0.8, ch * 2.2, dh * 1.6);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      scene.add(sunLight);

      const pointColor = isTechDecor ? 0xd8f3ff : 0xffefc6;
      const lightZPositions =
        config.shop_size === 'mega' ? [-dh * 0.6, 0, dh * 0.55] : [-dh * 0.45, dh * 0.35];
      lightZPositions.forEach((lz) => {
        [-hw * 0.55, hw * 0.55].forEach((lx) => {
          const pt = new THREE.PointLight(pointColor, 11, roomW * 1.3);
          pt.position.set(lx, ch - 0.55, lz);
          scene.add(pt);
        });
      });

      // 4. Decor-Specific Materials
      const floorMat = new THREE.MeshStandardMaterial({
        map: createFloorTexture(decor, config.shop_size === 'mega' ? 6 : 4),
        roughness: decor.floorStyle === 'parquet' ? 0.42 : 0.2,
        metalness: decor.floorStyle === 'tech_tile' ? 0.16 : 0.06,
      });
      const wallMat = new THREE.MeshStandardMaterial({
        color: decor.wallColor,
        roughness: 0.84,
      });
      const backWallMat = new THREE.MeshStandardMaterial({
        color: decor.backWallColor,
        roughness: 0.45,
        metalness: isTechDecor ? 0.25 : 0.1,
      });
      const wainscotMat = new THREE.MeshStandardMaterial({
        color: decor.wainscotColor,
        roughness: 0.46,
        metalness: 0.12,
      });
      const shelfMat = new THREE.MeshStandardMaterial({
        color: decor.shelfColor,
        roughness: isTechDecor ? 0.22 : 0.48,
        metalness: isTechDecor ? 0.2 : 0.06,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: decor.accentColor,
        roughness: 0.24,
        metalness: 0.78,
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: isTechDecor ? '#BAE6FD' : '#E0F7FA',
        transparent: true,
        opacity: 0.24,
        roughness: 0.08,
        metalness: 0.1,
      });
      const ledStripMat = new THREE.MeshBasicMaterial({ color: decor.ledColor });

      // 5. Floor & Entrance Carpet
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(roomW + 6, roomD + 10),
        floorMat
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const carpetLen = roomD * 0.82;
      const carpet = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.02, carpetLen),
        new THREE.MeshStandardMaterial({ color: decor.carpetColor, roughness: 0.9 })
      );
      carpet.position.set(0, 0.012, dh * 0.35);
      carpet.receiveShadow = true;
      scene.add(carpet);

      [-1.12, 1.12].forEach((cx) => {
        const border = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.024, carpetLen),
          accentMat
        );
        border.position.set(cx, 0.014, dh * 0.35);
        scene.add(border);
      });

      // 6. Back Wall, Side Walls, Ceiling & Recessed Spotlights
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 0.3, ch, 0.26),
        backWallMat
      );
      backWall.position.set(0, ch / 2, -dh);
      backWall.receiveShadow = true;
      scene.add(backWall);

      [-hw, hw].forEach((xPos) => {
        const sideWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.25, ch, roomD + 0.3),
          wallMat
        );
        sideWall.position.set(xPos, ch / 2, 0);
        sideWall.receiveShadow = true;
        scene.add(sideWall);

        const wainscot = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.88, roomD + 0.15),
          wainscotMat
        );
        wainscot.position.set(xPos, 0.44, 0);
        scene.add(wainscot);

        const trimLine = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 0.06, roomD + 0.15),
          accentMat
        );
        trimLine.position.set(xPos, 0.9, 0);
        scene.add(trimLine);
      });

      const ceiling = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 0.5, 0.26, roomD + 0.6),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9 })
      );
      ceiling.position.set(0, ch, 0);
      scene.add(ceiling);

      // Ceiling lights + Grand Columns for Mega/Large stores
      [-hw * 0.56, 0, hw * 0.56].forEach((lx) => {
        lightZPositions.forEach((lz) => {
          const fixture = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 0.26, 0.14, 16),
            accentMat
          );
          fixture.position.set(lx, ch - 0.18, lz);
          scene.add(fixture);
          const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), ledStripMat);
          bulb.rotation.x = Math.PI / 2;
          bulb.position.set(lx, ch - 0.26, lz);
          scene.add(bulb);
        });
      });

      if (config.shop_size === 'mega') {
        // Grand Luxury Mall Pillars
        [-hw * 0.45, hw * 0.45].forEach((px) => {
          [-dh * 0.3, dh * 0.3].forEach((pz) => {
            const col = new THREE.Mesh(
              new THREE.CylinderGeometry(0.24, 0.28, ch, 18),
              new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.22 })
            );
            col.position.set(px, ch / 2, pz);
            col.castShadow = true;
            scene.add(col);

            const ring = new THREE.Mesh(
              new THREE.TorusGeometry(0.28, 0.04, 10, 24),
              accentMat
            );
            ring.rotation.x = Math.PI / 2;
            ring.position.set(px, 0.9, pz);
            scene.add(ring);
          });
        });
      }

      // 7. Glass Shopfront Entrance, Display Windows, Doors & Exterior Awning
      const winWidth = Math.max(3.1, hw - 1.9);
      const winCenterX = 1.65 + winWidth / 2;
      [-winCenterX, winCenterX].forEach((wx) => {
        const pane = new THREE.Mesh(
          new THREE.BoxGeometry(winWidth, ch - 0.95, 0.08),
          glassMat
        );
        pane.position.set(wx, (ch - 0.45) / 2, dh + 0.08);
        scene.add(pane);

        const sill = new THREE.Mesh(
          new THREE.BoxGeometry(winWidth + 0.1, 0.46, 1.45),
          wainscotMat
        );
        sill.position.set(wx, 0.23, dh - 0.6);
        sill.receiveShadow = true;
        scene.add(sill);

        const sillTop = new THREE.Mesh(
          new THREE.BoxGeometry(winWidth + 0.16, 0.08, 1.5),
          new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.18 })
        );
        sillTop.position.set(wx, 0.49, dh - 0.6);
        scene.add(sillTop);
      });

      // Open Glass Entrance Doors with Accent Handles
      [-1.35, 1.35].forEach((dx) => {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.1, 0.06), glassMat);
        door.position.set(dx, 1.55, dh - 0.22);
        door.rotation.y = dx < 0 ? 0.55 : -0.55;
        scene.add(door);

        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 0.75, 10),
          accentMat
        );
        handle.position.set(dx + (dx < 0 ? 0.3 : -0.3), 1.45, dh - 0.42);
        scene.add(handle);
      });

      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 0.5, 0.16, 1.5),
        new THREE.MeshStandardMaterial({
          map: createAwningTexture(decor),
          roughness: 0.55,
        })
      );
      awning.position.set(0, ch - 0.55, dh + 0.68);
      awning.rotation.x = 0.26;
      awning.castShadow = true;
      scene.add(awning);

      [-hw + 0.12, hw - 0.12].forEach((px) => {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, ch + 0.08, 0.48),
          wainscotMat
        );
        pillar.position.set(px, ch / 2, dh + 0.12);
        pillar.castShadow = true;
        scene.add(pillar);
      });

      // 8. Dual Glowing Signboards (Interior + Exterior Fascia) with Real Store Logo
      const signSubtitle = `${store.region?.name_ar ?? 'جزيرة سقطرى'} • ${decor.labelAr}`;
      const initialSignTex = createSignboardTexture(store.name, signSubtitle, decor);
      const signFaceMat = new THREE.MeshBasicMaterial({ map: initialSignTex });

      const signWidth = Math.min(7.8, roomW * 0.54);
      const interiorSign = new THREE.Mesh(new THREE.BoxGeometry(signWidth, 1.55, 0.14), [
        accentMat,
        accentMat,
        accentMat,
        accentMat,
        signFaceMat,
        backWallMat,
      ]);
      interiorSign.position.set(0, ch - 1.18, -dh + 0.2);
      scene.add(interiorSign);

      const exteriorSign = new THREE.Mesh(
        new THREE.BoxGeometry(signWidth + 1.0, 1.35, 0.22),
        [accentMat, accentMat, accentMat, accentMat, signFaceMat, backWallMat]
      );
      exteriorSign.position.set(0, ch + 0.45, dh + 0.2);
      scene.add(exteriorSign);

      if (store.logo_url) {
        const logoImg = new Image();
        logoImg.crossOrigin = 'anonymous';
        logoImg.onload = () => {
          const logoSignTex = createSignboardTexture(
            store.name,
            signSubtitle,
            decor,
            logoImg
          );
          signFaceMat.map = logoSignTex;
          signFaceMat.needsUpdate = true;
        };
        logoImg.src = store.logo_url;
      }

      // 9. Luxury Reception / Cashier Counter Desk + POS Screen
      const counterZ = -dh + 1.55;
      const counterBase = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 1.06, 0.96),
        wainscotMat
      );
      counterBase.position.set(0, 0.53, counterZ);
      counterBase.castShadow = true;
      counterBase.receiveShadow = true;
      scene.add(counterBase);

      const counterTop = new THREE.Mesh(
        new THREE.BoxGeometry(3.96, 0.1, 1.12),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.16, metalness: 0.1 })
      );
      counterTop.position.set(0, 1.09, counterZ);
      scene.add(counterTop);

      const counterTrim = new THREE.Mesh(
        new THREE.BoxGeometry(3.86, 0.07, 1.02),
        accentMat
      );
      counterTrim.position.set(0, 0.97, counterZ);
      scene.add(counterTrim);

      const posStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), accentMat);
      posStand.position.set(1.05, 1.25, counterZ);
      scene.add(posStand);
      const posScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.38, 0.05),
        new THREE.MeshStandardMaterial({
          color: '#111827',
          emissive: decor.accentColor,
          emissiveIntensity: 0.55,
        })
      );
      posScreen.position.set(1.05, 1.5, counterZ);
      posScreen.rotation.y = -0.25;
      scene.add(posScreen);

      // 10. INTERACTIVE 3D SHOP OWNER / MERCHANT AVATAR BEHIND THE COUNTER!
      const clickableOwnerMeshes: THREE.Object3D[] = [];
      let ownerAvatarGroup: THREE.Group | null = null;
      let speechBubbleMesh: THREE.Mesh | null = null;

      if (config.show_owner_avatar) {
        ownerAvatarGroup = new THREE.Group();
        ownerAvatarGroup.position.set(-0.28, 0, counterZ - 0.72);

        // Tailored shoulders & torso standing behind the reception desk
        const suitMat = new THREE.MeshStandardMaterial({
          color: decor.backWallColor,
          roughness: 0.42,
          metalness: 0.12,
        });
        const torso = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.42, 1.12, 20),
          suitMat
        );
        torso.position.set(0, 0.96, 0);
        torso.castShadow = true;
        ownerAvatarGroup.add(torso);

        // Crisp white collar V & golden lapel pin
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.2, 0.24, 16),
          new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 })
        );
        collar.position.set(0, 1.46, 0.16);
        ownerAvatarGroup.add(collar);

        // Welcoming arms resting near counter
        [-0.38, 0.38].forEach((ax) => {
          const arm = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.09, 0.42, 6, 12),
            suitMat
          );
          arm.position.set(ax, 1.18, 0.12);
          arm.rotation.z = ax < 0 ? 0.24 : -0.24;
          arm.rotation.x = -0.35;
          ownerAvatarGroup?.add(arm);
        });

        // Glowing Circular Portrait Medallion Head with REAL Owner Photo!
        const initialPortraitTex = createOwnerPortraitTexture(
          ownerDisplayName,
          decor.accentColor
        );
        const portraitMat = new THREE.MeshBasicMaterial({
          map: initialPortraitTex,
          transparent: true,
        });

        const portraitBacking = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.42, 0.08, 32),
          accentMat
        );
        portraitBacking.rotation.x = Math.PI / 2;
        portraitBacking.position.set(0, 1.92, 0.02);
        ownerAvatarGroup.add(portraitBacking);

        const portraitFace = new THREE.Mesh(
          new THREE.CircleGeometry(0.4, 32),
          portraitMat
        );
        portraitFace.position.set(0, 1.92, 0.07);
        ownerAvatarGroup.add(portraitFace);

        // Floating Interactive Speech Bubble right above the shopkeeper
        const bubbleTex = createSpeechBubbleTexture(ownerDisplayName, decor.accentColor);
        const bubbleMat = new THREE.MeshBasicMaterial({
          map: bubbleTex,
          transparent: true,
        });
        speechBubbleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.58), bubbleMat);
        speechBubbleMesh.position.set(0, 2.66, 0.12);
        ownerAvatarGroup.add(speechBubbleMesh);

        // Load REAL owner photo dynamically
        if (ownerAvatarUrl) {
          const avImg = new Image();
          avImg.crossOrigin = 'anonymous';
          avImg.onload = () => {
            const loadedPortrait = createOwnerPortraitTexture(
              ownerDisplayName,
              decor.accentColor,
              avImg
            );
            portraitMat.map = loadedPortrait;
            portraitMat.needsUpdate = true;
          };
          avImg.src = ownerAvatarUrl;
        }

        scene.add(ownerAvatarGroup);
        clickableOwnerMeshes.push(torso, portraitBacking, portraitFace, speechBubbleMesh);
      }

      // 11. Center Island Showcase (adapts to decor & size)
      const islandRadius = config.shop_size === 'mega' ? 1.65 : 1.25;
      const islandBase = new THREE.Mesh(
        new THREE.CylinderGeometry(islandRadius, islandRadius + 0.1, 0.82, 28),
        wainscotMat
      );
      islandBase.position.set(0, 0.41, dh * 0.16);
      islandBase.castShadow = true;
      islandBase.receiveShadow = true;
      scene.add(islandBase);

      const islandTop = new THREE.Mesh(
        new THREE.CylinderGeometry(islandRadius + 0.14, islandRadius + 0.11, 0.1, 28),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.14, metalness: 0.1 })
      );
      islandTop.position.set(0, 0.87, dh * 0.16);
      scene.add(islandTop);

      const islandRing = new THREE.Mesh(
        new THREE.TorusGeometry(islandRadius + 0.1, 0.038, 12, 40),
        accentMat
      );
      islandRing.rotation.x = Math.PI / 2;
      islandRing.position.set(0, 0.83, dh * 0.16);
      scene.add(islandRing);

      // 12. DYNAMIC MULTI-TIER WALL SHELVES (Respects Admin's `shelf_tiers` 2..4 & `shelves_per_wall` 3..6!)
      const wallShelfLength = roomD - 2.9;
      const shelfCenterZ = -0.35;
      const tierCount = config.shelf_tiers; // 2, 3, or 4
      const minTierY = isClothingDecor ? 1.98 : 0.98;
      const maxTierY = Math.min(ch - 1.18, isClothingDecor ? ch - 1.15 : ch - 1.12);
      const tierHeights: number[] = [];

      if (isClothingDecor) {
        // Tier 0 is the lower gold hanging rail (y = 2.08), additional tiers sit cleanly above it
        tierHeights.push(2.08);
        for (let t = 1; t < tierCount; t++) {
          const frac = t / Math.max(1, tierCount - 1);
          tierHeights.push(2.42 + frac * Math.max(0.75, maxTierY - 2.42));
        }
      } else {
        for (let t = 0; t < tierCount; t++) {
          const frac = t / (tierCount - 1);
          tierHeights.push(minTierY + frac * (maxTierY - minTierY));
        }
      }

      const shelfXOffset = hw - 0.56;
      [-shelfXOffset, shelfXOffset].forEach((sx) => {
        // Vertical architectural posts along the full wall length
        const postCount = config.shelves_per_wall + 1;
        for (let i = 0; i < postCount; i++) {
          const pz =
            shelfCenterZ -
            wallShelfLength / 2 +
            (i / Math.max(1, postCount - 1)) * wallShelfLength;
          const post = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, ch - 0.9, 0.08),
            accentMat
          );
          post.position.set(sx, (ch - 0.9) / 2, pz);
          scene.add(post);
        }

        tierHeights.forEach((ty, tierIdx) => {
          if (isClothingDecor && tierIdx === 0) {
            // Gold hanging garment rail
            const rail = new THREE.Mesh(
              new THREE.CylinderGeometry(0.036, 0.036, wallShelfLength, 14),
              accentMat
            );
            rail.rotation.x = Math.PI / 2;
            rail.position.set(sx, ty, shelfCenterZ);
            scene.add(rail);

            const plinth = new THREE.Mesh(
              new THREE.BoxGeometry(0.92, 0.22, wallShelfLength + 0.1),
              wainscotMat
            );
            plinth.position.set(sx, 0.11, shelfCenterZ);
            scene.add(plinth);
          } else {
            const plank = new THREE.Mesh(
              new THREE.BoxGeometry(0.88, 0.09, wallShelfLength + 0.15),
              shelfMat
            );
            plank.position.set(sx, ty, shelfCenterZ);
            plank.castShadow = true;
            plank.receiveShadow = true;
            scene.add(plank);

            const led = new THREE.Mesh(
              new THREE.BoxGeometry(0.06, 0.03, wallShelfLength),
              ledStripMat
            );
            led.position.set(sx + (sx > 0 ? -0.36 : 0.36), ty - 0.06, shelfCenterZ);
            scene.add(led);
          }
        });
      });

      // 13. Decor-Specific Signature Architectural Props
      if (isClothingDecor) {
        // Full-length illuminated gold fitting mirror
        const mirrorFrame = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 2.38, 0.09),
          accentMat
        );
        mirrorFrame.position.set(-hw + 1.15, 1.25, -dh + 0.32);
        mirrorFrame.rotation.y = 0.55;
        scene.add(mirrorFrame);

        const mirrorGlass = new THREE.Mesh(
          new THREE.BoxGeometry(1.0, 2.22, 0.11),
          new THREE.MeshStandardMaterial({
            color: '#E8F4F8',
            roughness: 0.04,
            metalness: 0.92,
          })
        );
        mirrorGlass.position.set(-hw + 1.15, 1.25, -dh + 0.32);
        mirrorGlass.rotation.y = 0.55;
        scene.add(mirrorGlass);
      }

      if (isTechDecor) {
        // Futuristic glowing cyan vertical neon columns on back wall
        [-hw + 0.9, hw - 0.9].forEach((nx) => {
          const neonBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, ch - 0.8, 0.1),
            ledStripMat
          );
          neonBar.position.set(nx, ch / 2, -dh + 0.2);
          scene.add(neonBar);
        });
      }

      if (isOfficeDecor) {
        // Real Estate Executive Map Board on back corner
        const mapBoard = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 1.4, 0.09),
          accentMat
        );
        mapBoard.position.set(hw - 1.65, 2.25, -dh + 0.22);
        scene.add(mapBoard);
        const mapFace = new THREE.Mesh(
          new THREE.PlaneGeometry(1.94, 1.24),
          new THREE.MeshStandardMaterial({ color: '#1E4E68', emissive: '#0F2E40' })
        );
        mapFace.position.set(hw - 1.65, 2.25, -dh + 0.28);
        scene.add(mapFace);
      }

      if (isGroceryDecor) {
        // Supermarket promo header signs above side aisles
        [-shelfXOffset, shelfXOffset].forEach((sx) => {
          const headerBand = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.26, wallShelfLength),
            accentMat
          );
          headerBand.position.set(sx, ch - 0.65, shelfCenterZ);
          scene.add(headerBand);
        });
      }

      // Potted Socotra Plants
      const addPlant = (px: number, pz: number) => {
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.22, 0.55, 16),
          new THREE.MeshStandardMaterial({ color: '#C97B4B', roughness: 0.7 })
        );
        pot.position.set(px, 0.28, pz);
        pot.castShadow = true;
        scene.add(pot);

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.09, 0.85, 10),
          new THREE.MeshStandardMaterial({ color: '#8A5D36', roughness: 0.6 })
        );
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
      addPlant(-hw + 0.75, dh - 0.9);
      addPlant(hw - 0.75, dh - 0.9);
      if (!isClothingDecor) addPlant(-hw + 1.15, -dh + 0.75);
      if (!isOfficeDecor) addPlant(hw - 1.15, -dh + 0.75);

      // 14. DYNAMIC SLOT COORDINATES ENGINE (Generates exact coordinates for ALL tiers & bays!)
      const bays = config.shelves_per_wall;
      const bayZs: number[] = [];
      for (let i = 0; i < bays; i++) {
        const usableLen = wallShelfLength - 0.9;
        const frac = i / (bays - 1);
        bayZs.push(shelfCenterZ + usableLen / 2 - frac * usableLen);
      }

      const dynamicSlots: Record<
        ShelfSlotType,
        Array<{ pos: [number, number, number]; rotY: number; tierIdx: number }>
      > = {
        window_display: [
          { pos: [-winCenterX, 1.32, dh - 0.72], rotY: 0, tierIdx: 0 },
          { pos: [winCenterX, 1.32, dh - 0.72], rotY: 0, tierIdx: 0 },
        ],
        center_island: [
          { pos: [-0.54, 1.4, dh * 0.16 - 0.08], rotY: 0.28, tierIdx: 0 },
          { pos: [0.54, 1.4, dh * 0.16 - 0.08], rotY: -0.28, tierIdx: 0 },
          { pos: [0, 1.4, dh * 0.16 + 0.45], rotY: 0, tierIdx: 0 },
        ],
        right_lower: [],
        right_upper: [],
        left_lower: [],
        left_upper: [],
      };

      // Populate lower & upper slots across all configured shelf tiers!
      tierHeights.forEach((ty, tierIdx) => {
        const itemY =
          isClothingDecor && tierIdx === 0 ? ty - 0.52 : ty + 0.5;
        const rightKey: ShelfSlotType = tierIdx === 0 ? 'right_lower' : 'right_upper';
        const leftKey: ShelfSlotType = tierIdx === 0 ? 'left_lower' : 'left_upper';

        bayZs.forEach((bz) => {
          dynamicSlots[rightKey].push({
            pos: [shelfXOffset - 0.06, itemY, bz],
            rotY: -Math.PI / 2,
            tierIdx,
          });
          dynamicSlots[leftKey].push({
            pos: [-shelfXOffset + 0.06, itemY, bz],
            rotY: Math.PI / 2,
            tierIdx,
          });
        });
      });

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
        if (preferred && dynamicSlots[preferred]) {
          const idx = slotUsage[preferred];
          if (idx < dynamicSlots[preferred].length) {
            slotUsage[preferred] = idx + 1;
            return { slot: preferred, ...dynamicSlots[preferred][idx] };
          }
        }
        for (const fallback of slotOrder) {
          const idx = slotUsage[fallback];
          if (idx < dynamicSlots[fallback].length) {
            slotUsage[fallback] = idx + 1;
            return { slot: fallback, ...dynamicSlots[fallback][idx] };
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
                displayStyle: isClothingDecor ? 'mannequin_stand' : 'glass_case',
              },
              {
                product: null,
                title: isClothingDecor
                  ? 'أحدث تشكيلة ملابس'
                  : isTechDecor
                  ? 'أحدث الهواتف والأجهزة'
                  : 'منتجات مميزة قريباً',
                priceText: 'سوق سقطرى 3D',
                imgUrl: isClothingDecor
                  ? '/sections/fashion.jpg'
                  : isTechDecor
                  ? '/sections/electronics.jpg'
                  : '/sections/used.jpg',
                shelfSlot: 'right_lower',
                displayStyle: isClothingDecor ? 'clothing_hanger' : 'shelf_box',
              },
              {
                product: null,
                title: isClothingDecor
                  ? 'أثواب ومآزر فاخرة'
                  : isGroceryDecor
                  ? 'مواد غذائية طازجة'
                  : 'جودة سقطرية أصلية',
                priceText: 'متجر موثق',
                imgUrl: isClothingDecor
                  ? '/sections/fashion.jpg'
                  : isGroceryDecor
                  ? '/sections/food.jpg'
                  : '/sections/agriculture.jpg',
                shelfSlot: 'left_lower',
                displayStyle: isClothingDecor ? 'clothing_hanger' : 'shelf_box',
              },
              {
                product: null,
                title: 'عروض خاصة بالمحل',
                priceText: 'توصيل فوري',
                imgUrl: '/sections/socotra-banner.jpg',
                shelfSlot: 'window_display',
                displayStyle: isClothingDecor ? 'mannequin_stand' : 'glass_case',
              },
            ];

      const cardScale = bays >= 5 ? 0.84 : 0.96;

      itemsToRender.forEach((item) => {
        const placed = pickSlotTransform(item.shelfSlot);
        if (!placed) return;

        let effectiveStyle: Exclude<ProductDisplayStyle, 'auto'> = 'shelf_box';
        if (item.displayStyle && item.displayStyle !== 'auto') {
          effectiveStyle = item.displayStyle;
        } else if (isClothingDecor) {
          effectiveStyle =
            placed.slot === 'center_island' || placed.slot === 'window_display'
              ? 'mannequin_stand'
              : placed.tierIdx === 0
              ? 'clothing_hanger'
              : 'shelf_box';
        } else if (
          isTechDecor ||
          placed.slot === 'center_island' ||
          placed.slot === 'window_display'
        ) {
          effectiveStyle = 'glass_case';
        }

        const group = new THREE.Group();
        group.position.set(...placed.pos);
        group.rotation.y = placed.rotY;
        group.scale.setScalar(cardScale);

        const baseTex = createProductCardTexture(
          item.title,
          item.priceText,
          decor,
          undefined,
          effectiveStyle === 'clothing_hanger' || effectiveStyle === 'mannequin_stand'
        );
        const frontMat = new THREE.MeshStandardMaterial({
          map: baseTex,
          roughness: 0.34,
          metalness: 0.05,
        });
        const sideMat = new THREE.MeshStandardMaterial({
          color: decor.awningPrimary,
          roughness: 0.42,
          metalness: 0.14,
        });

        let hitTarget: THREE.Mesh;

        if (effectiveStyle === 'clothing_hanger') {
          const hook = new THREE.Mesh(
            new THREE.TorusGeometry(0.06, 0.015, 8, 16, Math.PI),
            accentMat
          );
          hook.position.set(0, 0.56, 0);
          group.add(hook);

          const hangerBar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10),
            shelfMat
          );
          hangerBar.rotation.z = Math.PI / 2;
          hangerBar.position.set(0, 0.46, 0);
          group.add(hangerBar);

          const garment = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.94, 0.11), [
            sideMat,
            sideMat,
            shelfMat,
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
          const base = new THREE.Mesh(
            new THREE.CylinderGeometry(0.26, 0.3, 0.07, 18),
            accentMat
          );
          base.position.set(0, -0.46, 0);
          group.add(base);

          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.035, 0.035, 0.42, 12),
            accentMat
          );
          pole.position.set(0, -0.25, 0);
          group.add(pole);

          const neck = new THREE.Mesh(
            new THREE.CylinderGeometry(0.09, 0.11, 0.14, 14),
            accentMat
          );
          neck.position.set(0, 0.54, 0);
          group.add(neck);

          const torsoCard = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.96, 0.18), [
            accentMat,
            accentMat,
            accentMat,
            accentMat,
            frontMat,
            sideMat,
          ]);
          torsoCard.position.set(0, 0.05, 0);
          torsoCard.castShadow = true;
          group.add(torsoCard);
          hitTarget = torsoCard;
          floatingStands.push(torsoCard);
        } else if (effectiveStyle === 'glass_case') {
          const innerCard = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.86, 0.14), [
            sideMat,
            sideMat,
            accentMat,
            sideMat,
            frontMat,
            sideMat,
          ]);
          innerCard.castShadow = true;
          group.add(innerCard);

          const glassCase = new THREE.Mesh(
            new THREE.BoxGeometry(0.84, 0.98, 0.42),
            glassMat
          );
          group.add(glassCase);

          const caseBottom = new THREE.Mesh(
            new THREE.BoxGeometry(0.86, 0.06, 0.44),
            accentMat
          );
          caseBottom.position.set(0, -0.5, 0);
          group.add(caseBottom);
          hitTarget = innerCard;
          floatingStands.push(innerCard);
        } else {
          const stand = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.16), [
            sideMat,
            sideMat,
            accentMat,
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
              decor,
              img,
              effectiveStyle === 'clothing_hanger' || effectiveStyle === 'mannequin_stand'
            );
            frontMat.map = loadedTex;
            frontMat.needsUpdate = true;
          };
          img.src = item.imgUrl;
        }
      });

      // 15. 3D Raycasting (Click/Tap on ANY Product OR on the 3D Shopkeeper Avatar!)
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;

      const activeRenderer = renderer;
      const activeControls = controls;

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };

      const onPointerUp = (e: PointerEvent) => {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
        const rect = activeRenderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        // Priority 1: Check if visitor tapped on the 3D Shop Owner / Speech Bubble!
        if (clickableOwnerMeshes.length > 0) {
          const ownerHits = raycaster.intersectObjects(clickableOwnerMeshes, false);
          if (ownerHits.length > 0) {
            openShopkeeperChat(null);
            return;
          }
        }

        // Priority 2: Check if visitor tapped on a 3D Product!
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const prod = meshToProduct.get(hits[0].object);
          if (prod) {
            setChatOpenInsideShop(false);
            setSelectedProduct(prod);
          }
        }
      };

      activeRenderer.domElement.addEventListener('pointerdown', onPointerDown);
      activeRenderer.domElement.addEventListener('pointerup', onPointerUp);

      // 16. Resize Observer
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

      // 17. Silky 60fps Animation Loop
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

        // Gentle breeze sway on hanging garments
        swayingGarments.forEach((g, idx) => {
          g.rotation.z = Math.sin(t * 1.4 + idx * 1.1) * 0.025;
        });

        // Gentle hover glow on hero center displays
        floatingStands.forEach((m, idx) => {
          m.position.y = (idx % 2 === 0 ? 0.04 : 0.02) + Math.sin(t * 2 + idx) * 0.025;
        });

        // Friendly welcoming breathing/bobbing motion for 3D Shopkeeper Avatar + Speech Bubble!
        if (ownerAvatarGroup) {
          ownerAvatarGroup.position.y = Math.sin(t * 1.8) * 0.035;
          ownerAvatarGroup.rotation.y = Math.sin(t * 0.9) * 0.08;
        }
        if (speechBubbleMesh) {
          speechBubbleMesh.position.y = 2.66 + Math.sin(t * 2.6) * 0.045;
        }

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
    config.shop_size,
    config.shelf_tiers,
    config.shelves_per_wall,
    config.decor_theme,
    config.show_owner_avatar,
    ownerAvatarUrl,
    ownerDisplayName,
    decor,
    sizeSpec,
    cameraPresets,
    displayProducts,
    isClothingDecor,
    isTechDecor,
    isGroceryDecor,
    isOfficeDecor,
  ]);

  return (
    <section
      className={
        isExpanded
          ? 'fixed inset-0 z-[95] flex flex-col bg-[#082414]'
          : 'mt-6 overflow-hidden rounded-[28px] border-2 border-[#6BC644] bg-white shadow-[0_18px_46px_rgba(12,68,34,0.16)]'
      }
    >
      {/* Top Interactive 3D Showroom Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E5F1E9] bg-gradient-to-l from-[#EEFBF0] via-white to-[#F7FAF7] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="socotra-pill-green flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white">
            <Box className="h-5 w-5 text-[#FFE066]" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-sm font-black text-[#0D5229] sm:text-base">
                {decor.emoji} {decor.labelAr} (3D)
              </h2>
              <span className="rounded-full bg-[#E5FAD2] px-2 py-0.5 font-latin text-[10px] font-black text-[#0D622F]">
                {sizeSpec.labelAr} • {config.shelf_tiers} طوابق
              </span>
            </div>
            <p className="text-[11px] font-semibold text-[#5E7068]">
              اسحب 360° للتجول، اضغط على أي بضاعة للشراء، أو اضغط على مجسم البائع للدردشة المباشرة داخل المحل!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {config.show_owner_avatar && (
            <button
              type="button"
              onClick={() => openShopkeeperChat(null)}
              className="socotra-pill-green inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-black text-white shadow-sm"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#FFE066]" />
              تحدث مع البائع
            </button>
          )}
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
        {(Object.keys(cameraPresets) as CameraPresetId[]).map((presetKey) => (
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
            {cameraPresets[presetKey].label}
          </button>
        ))}
      </div>

      {/* LIVE 3D WEBGL SHOWROOM CANVAS */}
      <div
        className={
          isExpanded
            ? 'relative flex-1 w-full bg-[#D7EEF9]'
            : 'relative h-[420px] w-full bg-[#D7EEF9] sm:h-[510px]'
        }
      >
        {webglError ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <StoreIcon className="mb-3 h-10 w-10 text-[#0D622F]" />
            <p className="text-sm font-black text-[#0D5229]">
              جهازك لا يدعم عرض WebGL ثلاثي الأبعاد حالياً
            </p>
            <p className="mt-1 text-xs text-[#5E7068]">
              يمكنك تصفح جميع منتجات المحل بالأسفل أو التحدث مع البائع مباشرة.
            </p>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
          />
        )}

        {!selectedProduct && !chatOpenInsideShop && !webglError && (
          <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#072B15]/75 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-md">
            <Move3d className="h-3.5 w-3.5 text-[#FFE066]" />
            <span>اضغط على أي بضاعة للشراء أو على البائع للدردشة 💬</span>
          </div>
        )}

        {/* Selected 3D Product Quick-Buy HUD Card */}
        {selectedProduct && !chatOpenInsideShop && (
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
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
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
                  onClick={() => openShopkeeperChat(selectedProduct)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#35A645] bg-[#EEFAEF] px-2.5 py-1 text-[11px] font-extrabold text-[#0D5229]"
                >
                  <MessageSquare className="h-3 w-3" />
                  اسأل البائع
                </button>
                {onInspectProduct && (
                  <button
                    type="button"
                    onClick={() => onInspectProduct(selectedProduct)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D4E9DA] bg-[#F4FAF5] px-2.5 py-1 text-[11px] font-bold text-[#0D5229]"
                  >
                    <Eye className="h-3 w-3" />
                    التفاصيل
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onInquireProduct(selectedProduct)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D4E9DA] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0D5229]"
                >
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

        {/* IN-STORE LIVE CHAT OVERLAY RIGHT INSIDE THE 3D SHOWROOM */}
        {chatOpenInsideShop && (
          <InStoreLiveChatPanel
            store={store}
            ownerAvatarUrl={ownerAvatarUrl}
            ownerDisplayName={ownerDisplayName}
            ownerGreeting={ownerGreeting}
            contextProduct={chatContextProduct}
            onClose={() => setChatOpenInsideShop(false)}
          />
        )}
      </div>

      {/* Bottom Live Service Counter Bar */}
      {displayProducts.length > 0 && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-[#EBF3ED] bg-[#F8FCF9] px-4 py-2">
          <span className="shrink-0 text-[11px] font-black text-[#0D5229]">
            بضائع المحل ({displayProducts.length}):
          </span>
          {displayProducts.map((prod) => {
            const active = selectedProduct?.id === prod.id;
            return (
              <button
                key={prod.id}
                type="button"
                onClick={() => {
                  setChatOpenInsideShop(false);
                  setSelectedProduct(prod);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
                  active
                    ? 'border-[#0D622F] bg-[#0D622F] text-white'
                    : 'border-[#DCECE0] bg-white text-[#163628] hover:border-[#6BC644]'
                }`}
              >
                <span className="max-w-[120px] truncate">{prod.title}</span>
                <span
                  className={`font-latin text-[10px] ${
                    active ? 'text-[#FFE066]' : 'text-[#14813B]'
                  }`}
                >
                  {formatPrice(prod.price, prod.currency)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5F1E9] bg-white px-4 py-3 text-xs sm:px-5">
        <span className="font-extrabold text-[#0D5229]">
          🏪 {store.name} •{' '}
          {displayProducts.length > 0
            ? `${displayProducts.length} بضاعة مرتبة على ${config.shelf_tiers} طوابق رفوف (سعة الصالة ${totalShelfCapacity})`
            : `صالة عرض ${sizeSpec.labelAr} جاهزة — سعة ${totalShelfCapacity} منتجاً`}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => openShopkeeperChat(null)}
            icon={<MessageSquare className="h-3.5 w-3.5" />}
          >
            دردشة داخل المحل مع {ownerDisplayName}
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
