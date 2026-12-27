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
import type { Store, StoreProduct } from '../../types/database';
import { formatPrice } from '../../lib/utils';
import { Button } from '../ui/Button';

interface StoreVirtualShopfrontProps {
  store: Store;
  products: StoreProduct[];
  onAddToCart: (product: StoreProduct) => void;
  onInquireProduct: (product: StoreProduct) => void;
  onOpenLiveChat: () => void;
}

type CameraPresetId = 'overview' | 'entrance' | 'right_shelf' | 'left_shelf' | 'counter';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: {
    label: 'جولة 3D شاملة',
    pos: [0, 3.3, 6.2],
    target: [0, 1.45, -1.2],
  },
  entrance: {
    label: 'واجهة وبوابة المحل',
    pos: [0, 2.35, 8.2],
    target: [0, 1.8, -2.5],
  },
  right_shelf: {
    label: 'الرفوف اليمنى',
    pos: [-1.1, 1.95, 0.9],
    target: [4.8, 1.55, -0.5],
  },
  left_shelf: {
    label: 'الرفوف اليسرى',
    pos: [1.1, 1.95, 0.9],
    target: [-4.8, 1.55, -0.5],
  },
  counter: {
    label: 'الوسط والكاشير',
    pos: [2.2, 2.0, 2.8],
    target: [0, 1.25, -2.4],
  },
};

function createMarbleFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F3F7F2';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle marble tiles
  const step = 128;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const alt = ((x / step) + (y / step)) % 2 === 0;
      ctx.fillStyle = alt ? '#F7FAF7' : '#ECF4EE';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = '#D5E5D9';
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
  const stripes = 12;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0D622F' : '#FFFFFF';
    ctx.fillRect(i * sw, 0, sw, 128);
  }
  // Bottom gold trim
  ctx.fillStyle = '#E9A83A';
  ctx.fillRect(0, 114, 512, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignboardTexture(storeName: string, subtitle: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 320);
  grad.addColorStop(0, '#094722');
  grad.addColorStop(0.5, '#0F6B33');
  grad.addColorStop(1, '#1B8C40');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 320);

  // Gold double frame
  ctx.strokeStyle = '#FFE066';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 996, 292);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, 972, 268);

  // Store Name
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.font = '900 66px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(storeName.slice(0, 32), 512, 130);

  // Gold divider
  ctx.fillStyle = '#FFE066';
  ctx.fillRect(362, 188, 300, 5);

  // Subtitle
  ctx.fillStyle = '#D9FCE3';
  ctx.font = '700 32px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(subtitle.slice(0, 48), 512, 240);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createProductCardTexture(title: string, priceText: string, img?: HTMLImageElement): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 460;
  const ctx = c.getContext('2d')!;

  // White boutique frame
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 384, 460);

  // Product photo area
  ctx.fillStyle = '#EAF5EC';
  ctx.fillRect(16, 16, 352, 290);
  if (img && img.complete && img.naturalWidth > 0) {
    // Cover-fit image cleanly
    const scale = Math.max(352 / img.naturalWidth, 290 / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(16, 16, 352, 290);
    ctx.clip();
    ctx.drawImage(img, 16 + (352 - dw) / 2, 16 + (290 - dh) / 2, dw, dh);
    ctx.restore();
  } else {
    // Stylish green gradient placeholder
    const g = ctx.createLinearGradient(16, 16, 368, 306);
    g.addColorStop(0, '#147A37');
    g.addColorStop(1, '#2EA93F');
    ctx.fillStyle = g;
    ctx.fillRect(16, 16, 352, 290);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 42px Tajawal, "Segoe UI", sans-serif';
    ctx.fillText('سوق سقطرى', 192, 160);
  }

  // Price badge pill
  ctx.fillStyle = '#0D622F';
  ctx.fillRect(24, 322, 336, 54);
  ctx.fillStyle = '#FFE066';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 28px Inter, "Segoe UI", sans-serif';
  ctx.fillText(priceText, 192, 350);

  // Title
  ctx.fillStyle = '#14261E';
  ctx.direction = 'rtl';
  ctx.font = '800 24px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(title.slice(0, 24), 192, 415);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * GENUINE INTERACTIVE THREE.JS WEBGL 3D STORE SHOWROOM:
 * Real 3D room (walls, marble floor, striped awning, glowing store signboard,
 * ceiling spotlights, wooden/glass 3D shelves, center display island, cashier desk,
 * potted Socotra plants, 360° touch/mouse orbit + zoom + clickable 3D product stands!).
 */
export const StoreVirtualShopfront: React.FC<StoreVirtualShopfrontProps> = ({
  store,
  products,
  onAddToCart,
  onInquireProduct,
  onOpenLiveChat,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [autoRotate, setAutoRotate] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [webglError, setWebglError] = useState(false);

  const targetPresetRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    lerping: boolean;
  }>({
    pos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
    lerping: false,
  });
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const displayProducts = useMemo(() => products.slice(0, 10), [products]);

  const applyCameraPreset = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    const p = CAMERA_PRESETS[presetId];
    targetPresetRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
      lerping: true,
    };
    if (presetId !== 'overview') {
      setAutoRotate(false);
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 1. Scene & Bright Coastal Atmosphere
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#DDF0FA');
    scene.fog = new THREE.Fog('#EAF6FA', 14, 30);

    // 2. Camera & 360° Touch/Mouse OrbitControls
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.25;
    controls.minDistance = 2.0;
    controls.maxDistance = 11.5;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.55;

    const stopLerpOnUserInteract = () => {
      targetPresetRef.current.lerping = false;
    };
    controls.addEventListener('start', stopLerpOnUserInteract);

    // 3. Boutique Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbe3d2, 1.05);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff8e7, 1.0);
    dirLight.position.set(4, 9, 7);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    scene.add(dirLight);

    const warmSpot1 = new THREE.PointLight(0xffe9b3, 12, 12);
    warmSpot1.position.set(-3.2, 3.8, -0.5);
    scene.add(warmSpot1);

    const warmSpot2 = new THREE.PointLight(0xffe9b3, 12, 12);
    warmSpot2.position.set(3.2, 3.8, -0.5);
    scene.add(warmSpot2);

    const signLight = new THREE.PointLight(0xfff5d1, 10, 10);
    signLight.position.set(0, 3.5, -3.5);
    scene.add(signLight);

    // 4. Real 3D Room Architecture (Floor, Back Wall, Side Walls, Ceiling, Awning)
    const floorMat = new THREE.MeshStandardMaterial({
      map: createMarbleFloorTexture(),
      roughness: 0.24,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#F6FAF6', roughness: 0.85 });
    const emeraldWallMat = new THREE.MeshStandardMaterial({
      color: '#0D5A2B',
      roughness: 0.45,
      metalness: 0.1,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#B9854E',
      roughness: 0.52,
      metalness: 0.05,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#E9A83A',
      roughness: 0.28,
      metalness: 0.72,
    });

    // Back Feature Wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.2, 4.4, 0.25), emeraldWallMat);
    backWall.position.set(0, 2.2, -4.6);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // Left & Right Walls with Emerald Wainscoting
    [-5.5, 5.5].forEach((xPos) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.4, 9.6), wallMat);
      sideWall.position.set(xPos, 2.2, 0.1);
      sideWall.receiveShadow = true;
      scene.add(sideWall);

      const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 9.5), emeraldWallMat);
      baseTrim.position.set(xPos, 0.45, 0.1);
      scene.add(baseTrim);

      const goldStrip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 9.5), goldMat);
      goldStrip.position.set(xPos, 0.92, 0.1);
      scene.add(goldStrip);
    });

    // Ceiling Slab & Recessed Lights
    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.25, 9.8),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9 })
    );
    ceiling.position.set(0, 4.4, 0.1);
    scene.add(ceiling);

    [-3, 0, 3].forEach((lx) => {
      [-2, 1.5].forEach((lz) => {
        const fixture = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.28, 0.14, 16),
          goldMat
        );
        fixture.position.set(lx, 4.24, lz);
        scene.add(fixture);
        const bulb = new THREE.Mesh(
          new THREE.CircleGeometry(0.18, 16),
          new THREE.MeshBasicMaterial({ color: '#FFF7CC' })
        );
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(lx, 4.16, lz);
        scene.add(bulb);
      });
    });

    // Front Boutique Striped 3D Awning + Entrance Pillars
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.18, 1.55),
      new THREE.MeshStandardMaterial({ map: createAwningTexture(), roughness: 0.6 })
    );
    awning.position.set(0, 3.85, 5.15);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    scene.add(awning);

    [-5.35, 5.35].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 0.45), emeraldWallMat);
      pillar.position.set(px, 2.2, 4.8);
      pillar.castShadow = true;
      scene.add(pillar);
    });

    // 5. Glowing 3D Store Signboard on Back Wall (with REAL store name & Socotra region!)
    const signTex = createSignboardTexture(
      store.name,
      `${store.region?.name_ar ?? 'جزيرة سقطرى'} • مفتوح الآن لاستقبال الزبائن`
    );
    const signboard = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 1.65, 0.14),
      [
        goldMat,
        goldMat,
        goldMat,
        goldMat,
        new THREE.MeshBasicMaterial({ map: signTex }),
        emeraldWallMat,
      ]
    );
    signboard.position.set(0, 3.05, -4.4);
    scene.add(signboard);

    // 6. Luxury 3D Cashier / Service Counter Desk in Front of Back Wall
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 0.95), emeraldWallMat);
    counterBase.position.set(0, 0.525, -3.1);
    counterBase.castShadow = true;
    counterBase.receiveShadow = true;
    scene.add(counterBase);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.55, 0.1, 1.08),
      new THREE.MeshStandardMaterial({ color: '#FAFBF9', roughness: 0.18, metalness: 0.1 })
    );
    counterTop.position.set(0, 1.08, -3.1);
    counterTop.castShadow = true;
    scene.add(counterTop);

    const counterGold = new THREE.Mesh(new THREE.BoxGeometry(3.44, 0.07, 0.98), goldMat);
    counterGold.position.set(0, 0.96, -3.1);
    scene.add(counterGold);

    // Sleek 3D POS Screen on Counter
    const posStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), goldMat);
    posStand.position.set(0.85, 1.24, -3.1);
    scene.add(posStand);
    const posScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.36, 0.05),
      new THREE.MeshStandardMaterial({ color: '#111827', emissive: '#0E6A30', emissiveIntensity: 0.55 })
    );
    posScreen.position.set(0.85, 1.48, -3.1);
    posScreen.rotation.y = -0.25;
    scene.add(posScreen);

    // 7. Center Luxury Island Display Table
    const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.82, 24), emeraldWallMat);
    islandBase.position.set(0, 0.41, 0.6);
    islandBase.castShadow = true;
    islandBase.receiveShadow = true;
    scene.add(islandBase);

    const islandTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.28, 0.09, 24),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.15, metalness: 0.12 })
    );
    islandTop.position.set(0, 0.86, 0.6);
    scene.add(islandTop);

    const islandRing = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.035, 12, 36), goldMat);
    islandRing.rotation.x = Math.PI / 2;
    islandRing.position.set(0, 0.82, 0.6);
    scene.add(islandRing);

    // 8. 3D Wooden & Gold Display Shelves on Left & Right Walls (2 tiers each)
    const shelfYs = [1.12, 2.32];
    [-4.95, 4.95].forEach((sx) => {
      // Vertical brass shelf frames
      [-3.1, -0.5, 2.1].forEach((sz) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.2, 0.08), goldMat);
        post.position.set(sx, 1.6, sz);
        scene.add(post);
      });
      shelfYs.forEach((sy) => {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 6.2), woodMat);
        plank.position.set(sx, sy, -0.5);
        plank.castShadow = true;
        plank.receiveShadow = true;
        scene.add(plank);
      });
    });

    // 9. Potted Socotra Decorative Plants in Corners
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
    addPlant(-4.4, 4.1);
    addPlant(4.4, 4.1);
    addPlant(-4.2, -3.7);
    addPlant(4.2, -3.7);

    // 10. Place Interactive 3D Product Stands on Shelves & Center Island
    const clickableMeshes: THREE.Object3D[] = [];
    const meshToProduct = new Map<THREE.Object3D, StoreProduct>();

    const slots: { pos: [number, number, number]; rotY: number }[] = [
      // Center Island Hero Stands (2)
      { pos: [-0.45, 1.38, 0.6], rotY: 0.25 },
      { pos: [0.45, 1.38, 0.6], rotY: -0.25 },
      // Right Wall Shelves (4)
      { pos: [4.88, 1.66, 1.2], rotY: -Math.PI / 2 },
      { pos: [4.88, 1.66, -1.6], rotY: -Math.PI / 2 },
      { pos: [4.88, 2.86, 1.2], rotY: -Math.PI / 2 },
      { pos: [4.88, 2.86, -1.6], rotY: -Math.PI / 2 },
      // Left Wall Shelves (4)
      { pos: [-4.88, 1.66, 1.2], rotY: Math.PI / 2 },
      { pos: [-4.88, 1.66, -1.6], rotY: Math.PI / 2 },
      { pos: [-4.88, 2.86, 1.2], rotY: Math.PI / 2 },
      { pos: [-4.88, 2.86, -1.6], rotY: Math.PI / 2 },
    ];

    const itemsToPlace: Array<{
      product: StoreProduct | null;
      title: string;
      priceText: string;
      imgUrl: string | null;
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
          }))
        : [
            { product: null, title: store.name, priceText: 'مرحباً بك في المحل', imgUrl: store.logo_url || store.cover_url || '/sections/socotra-banner.jpg' },
            { product: null, title: 'بضائع مميزة قريباً', priceText: 'سوق سقطرى 3D', imgUrl: '/sections/used.jpg' },
            { product: null, title: 'جودة مضمونة', priceText: 'متجر موثق', imgUrl: '/sections/agriculture.jpg' },
            { product: null, title: 'توصيل داخل سقطرى', priceText: 'اطلب الآن', imgUrl: '/sections/fashion.jpg' },
          ];

    const animatedStands: THREE.Mesh[] = [];

    itemsToPlace.slice(0, slots.length).forEach((item, idx) => {
      const slot = slots[idx];
      const baseTex = createProductCardTexture(item.title, item.priceText);
      const frontMat = new THREE.MeshStandardMaterial({
        map: baseTex,
        roughness: 0.35,
        metalness: 0.05,
      });
      const sideMat = new THREE.MeshStandardMaterial({
        color: '#0D622F',
        roughness: 0.4,
        metalness: 0.15,
      });

      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.16), [
        sideMat,
        sideMat,
        goldMat,
        sideMat,
        frontMat,
        sideMat,
      ]);
      stand.position.set(...slot.pos);
      stand.rotation.y = slot.rotY;
      stand.castShadow = true;
      scene.add(stand);

      if (idx < 2) {
        animatedStands.push(stand);
      }

      if (item.product) {
        clickableMeshes.push(stand);
        meshToProduct.set(stand, item.product);
      }

      // Async load real product photo into the 3D display stand
      if (item.imgUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const freshTex = createProductCardTexture(item.title, item.priceText, img);
          frontMat.map = freshTex;
          frontMat.needsUpdate = true;
        };
        img.src = item.imgUrl;
      }
    });

    // 11. 3D Raycasting on Click/Tap to inspect any 3D Product Stand
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      // Only treat as tap/click if finger/mouse didn't drag
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const prod = meshToProduct.get(hits[0].object);
        if (prod) setSelectedProduct(prod);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // 12. Resize Observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // 13. Smooth Animation Loop
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      controls.autoRotate = autoRotateRef.current && !targetPresetRef.current.lerping;

      if (targetPresetRef.current.lerping) {
        camera.position.lerp(targetPresetRef.current.pos, 0.08);
        controls.target.lerp(targetPresetRef.current.target, 0.08);
        if (
          camera.position.distanceTo(targetPresetRef.current.pos) < 0.05 &&
          controls.target.distanceTo(targetPresetRef.current.target) < 0.05
        ) {
          targetPresetRef.current.lerping = false;
        }
      }

      // Subtle floating levitation on the 2 center hero island displays
      animatedStands.forEach((mesh, i) => {
        mesh.position.y = 1.38 + Math.sin(t * 2.1 + i * 1.6) * 0.035;
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', stopLerpOnUserInteract);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, [store.id, store.name, store.region?.name_ar, store.logo_url, store.cover_url, displayProducts]);

  return (
    <section
      className={
        isExpanded
          ? 'fixed inset-0 z-[95] flex flex-col bg-[#082414]'
          : 'mt-6 overflow-hidden rounded-[28px] border-2 border-[#6BC644] bg-white shadow-[0_16px_42px_rgba(12,68,34,0.14)]'
      }
    >
      {/* Top Interactive 3D Boutique Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E5F1E9] bg-gradient-to-l from-[#EEFBF0] via-white to-[#F7FAF7] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="socotra-pill-green flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white">
            <Box className="h-5 w-5 text-[#FFE066]" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black text-[#0D5229] sm:text-base">
                المحل الحقيقي ثلاثي الأبعاد (3D)
              </h2>
              <span className="rounded-full bg-[#E5FAD2] px-2 py-0.5 font-latin text-[10px] font-black text-[#0D622F]">
                360° WebGL
              </span>
            </div>
            <p className="text-[11px] font-semibold text-[#5E7068]">
              اسحب بإصبعك أو الماوس للدوران داخل المحل واضغط على أي منتج على الرفوف!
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

      {/* Camera Tour Quick Presets Bar */}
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
            ? 'relative flex-1 w-full bg-[#DDF0FA]'
            : 'relative h-[380px] w-full bg-[#DDF0FA] sm:h-[460px]'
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

        {/* Subtle Floating Interaction Hint */}
        {!selectedProduct && !webglError && (
          <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#072B15]/70 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-md">
            <Move3d className="h-3.5 w-3.5 text-[#FFE066]" />
            <span>اسحب 360° للتجول • قرّب للتفاصيل</span>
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
          🏪 {store.name} • {displayProducts.length > 0 ? `${displayProducts.length} منتج معروض على الرفوف 3D` : 'صالة عرض 3D جاهزة لاستقبال بضائعك'}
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
