import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Eye,
  Headphones,
  Home,
  Layers,
  Maximize2,
  MessageSquare,
  Minimize2,
  RotateCw,
  Search,
  ShoppingCart,
  Store as StoreIcon,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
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
import { BUSINESS_TYPE_LABELS } from '../../lib/constants';
import { formatPrice } from '../../lib/utils';
import { InStoreLiveChatPanel } from './InStoreLiveChatPanel';

interface StoreVirtualShopfrontProps {
  store: Store;
  products: StoreProduct[];
  cartCount?: number;
  onOpenCart?: () => void;
  onAddToCart: (product: StoreProduct) => void;
  onBuyNow?: (product: StoreProduct) => void;
  onInquireProduct: (product: StoreProduct) => void;
  onInspectProduct?: (product: StoreProduct) => void;
  onOpenLiveChat: () => void;
  onOpenHelp?: () => void;
  onBackToStores?: () => void;
}

type CameraPresetId =
  | 'walk_in'
  | 'overview'
  | 'window'
  | 'right_shelf'
  | 'left_shelf'
  | 'owner_chat';

const SHELF_ZONE_META: Record<
  ShelfSlotType,
  { label: string; icon: string; shortLabel: string }
> = {
  center_island: {
    label: 'طاولة العرض الوسطى VIP',
    shortLabel: 'طاولة الوسط',
    icon: '👑',
  },
  left_lower: {
    label: 'الرف الأيسر (منتجات مميزة)',
    shortLabel: 'القسم الأيسر',
    icon: '🍯',
  },
  right_lower: {
    label: 'الرف الأيمن (تشكيلة المحل)',
    shortLabel: 'القسم الأيمن',
    icon: '🎁',
  },
  left_upper: {
    label: 'الأرفف اليسرى العلوية',
    shortLabel: 'الأيسر العلوي',
    icon: '✨',
  },
  right_upper: {
    label: 'الأرفف اليمنى العلوية',
    shortLabel: 'الأيمن العلوي',
    icon: '🛍️',
  },
  window_display: {
    label: 'فاترينة الواجهة الأمامية',
    shortLabel: 'الواجهة',
    icon: '🪟',
  },
};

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

/** High-gloss veined warm cream marble floor (matches the luxury gallery mockup!) */
function createLuxuryFloorTexture(
  decor: DecorThemeSpec,
  repeatScale: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (decor.floorStyle === 'parquet') {
    ctx.fillStyle = '#F5EFE4';
    ctx.fillRect(0, 0, 512, 512);
    const plankW = 128;
    const plankH = 32;
    for (let y = 0; y < 512; y += plankH) {
      const offset = ((y / plankH) % 2) * (plankW / 2);
      for (let x = -plankW; x < 512 + plankW; x += plankW) {
        const alt = ((x + y) / 32) % 2 === 0;
        ctx.fillStyle = alt ? '#F6F0E4' : '#ECE2CF';
        ctx.fillRect(x + offset + 1, y + 1, plankW - 2, plankH - 2);
        ctx.strokeStyle = 'rgba(155, 120, 75, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + offset + 1, y + 1, plankW - 2, plankH - 2);
      }
    }
  } else {
    // High-gloss warm cream-beige veined Italian marble tiles
    ctx.fillStyle = '#F8F4EC';
    ctx.fillRect(0, 0, 512, 512);
    const step = 128;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const alt = (x / step + y / step) % 2 === 0;
        ctx.fillStyle = alt ? '#FAF7F1' : '#F3ECE0';
        ctx.fillRect(x + 2, y + 2, step - 4, step - 4);

        // Soft warm gold-grey marble veins
        ctx.strokeStyle = 'rgba(196, 178, 146, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + 10, y + 18);
        ctx.bezierCurveTo(x + 48, y + 52, x + 78, y + 40, x + 116, y + 112);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(218, 206, 186, 0.45)';
        ctx.lineWidth = 1.5;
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

/**
 * Panoramic Luxury Rounded Fascia Signboard (EXACTLY matching the mockup!):
 * - Deep emerald gradient with glowing golden rounded border
 * - Real Socotra Dragon's Blood Tree scenic horizon blended seamlessly on the right
 * - Real Store Logo / emblem glowing on the left
 * - Crisp bold white Arabic Store Name + subtitle in the center
 */
function createPanoramicFasciaTexture(
  storeName: string,
  subtitle: string,
  decor: DecorThemeSpec,
  logoImg?: HTMLImageElement,
  scenicImg?: HTMLImageElement
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1400;
  c.height = 310;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 1400, 310);

  // Outer emerald rounded frame
  ctx.save();
  drawRoundedRectPath(ctx, 10, 10, 1380, 290, 44);
  const bgGrad = ctx.createLinearGradient(0, 0, 1400, 310);
  bgGrad.addColorStop(0, decor.signGradStart);
  bgGrad.addColorStop(0.55, decor.signGradMid);
  bgGrad.addColorStop(1, decor.signGradEnd);
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.clip();

  // Blend real Socotra scenic Dragon's Blood Tree landscape on the right side!
  if (scenicImg && scenicImg.complete && scenicImg.naturalWidth > 0) {
    const sw = 540;
    const sh = 310;
    ctx.drawImage(scenicImg, 1400 - sw, 0, sw, sh);
    const fadeGrad = ctx.createLinearGradient(1400 - sw, 0, 1400 - sw + 220, 0);
    fadeGrad.addColorStop(0, decor.signGradMid);
    fadeGrad.addColorStop(0.55, 'rgba(15, 79, 44, 0.72)');
    fadeGrad.addColorStop(1, 'rgba(15, 79, 44, 0.08)');
    ctx.fillStyle = fadeGrad;
    ctx.fillRect(1400 - sw, 0, 260, sh);
  }

  // Soft warm ambient glow behind logo on the left
  const leftGlow = ctx.createRadialGradient(175, 155, 20, 175, 155, 160);
  leftGlow.addColorStop(0, 'rgba(255, 224, 102, 0.32)');
  leftGlow.addColorStop(1, 'rgba(255, 224, 102, 0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(10, 10, 360, 290);

  // Real Store Logo on the left inside illuminated rounded gold frame
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const lx = 74;
    const ly = 64;
    const ls = 182;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRectPath(ctx, lx - 6, ly - 6, ls + 12, ls + 12, 34);
    ctx.fill();
    ctx.strokeStyle = '#F7D774';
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

  // Store Name & Subtitle centered with subtle warm shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#FFFFFF';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(storeName.slice(0, 26), 680, 126);

  ctx.shadowBlur = 6;
  ctx.fillStyle = '#F7F3DF';
  ctx.font = '700 34px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(subtitle.slice(0, 42), 680, 210);
  ctx.restore();

  // Glowing golden inner rounded molding rim (exactly like the mockup!)
  drawRoundedRectPath(ctx, 16, 16, 1368, 278, 38);
  ctx.strokeStyle = '#F9E28B';
  ctx.lineWidth = 9;
  ctx.stroke();

  drawRoundedRectPath(ctx, 26, 26, 1348, 258, 30);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Cream-White Back Feature Wall Panel with Golden Halo Border + Logo + Title (Matches Mockup Back Wall!) */
function createBackFeatureWallTexture(
  storeName: string,
  subtitle: string,
  decor: DecorThemeSpec,
  logoImg?: HTMLImageElement
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 640;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(512, 290, 40, 512, 320, 560);
  grad.addColorStop(0, '#FFFDF7');
  grad.addColorStop(1, '#F3EDE0');
  ctx.fillStyle = grad;
  drawRoundedRectPath(ctx, 12, 12, 1000, 616, 46);
  ctx.fill();

  // Warm golden illuminated outline border
  ctx.strokeStyle = '#F5D67B';
  ctx.lineWidth = 14;
  ctx.stroke();

  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const ls = 210;
    const lx = 512 - ls / 2;
    const ly = 72;
    ctx.save();
    drawRoundedRectPath(ctx, lx, ly, ls, ls, 36);
    ctx.clip();
    const scale = Math.max(ls / logoImg.naturalWidth, ls / logoImg.naturalHeight);
    const dw = logoImg.naturalWidth * scale;
    const dh = logoImg.naturalHeight * scale;
    ctx.drawImage(logoImg, lx + (ls - dw) / 2, ly + (ls - dh) / 2, dw, dh);
    ctx.restore();
  }

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = decor.backWallColor;
  ctx.font = '900 76px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(storeName.slice(0, 22), 512, 378);

  ctx.fillStyle = '#395547';
  ctx.font = '700 34px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(subtitle.slice(0, 38), 512, 462);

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

  ctx.save();
  ctx.beginPath();
  ctx.arc(192, 192, 184, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();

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
  c.height = 180;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 640, 180);

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRectPath(ctx, 14, 12, 612, 128, 40);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(295, 138);
  ctx.lineTo(345, 138);
  ctx.lineTo(320, 172);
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
  ctx.fillText(`💬 تحدث مع ${ownerName.slice(0, 18)}`, 320, 58);

  ctx.fillStyle = '#15803D';
  ctx.font = '700 23px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText('اضغط عليّ للدردشة المباشرة داخل المحل', 320, 106);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRealProductPhotoTexture(
  title: string,
  decor: DecorThemeSpec,
  img?: HTMLImageElement
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 420;
  c.height = 460;
  const ctx = c.getContext('2d')!;

  if (img && img.complete && img.naturalWidth > 0) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 420, 460);
    const scale = Math.max(420 / img.naturalWidth, 460 / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (420 - dw) / 2, (460 - dh) / 2, dw, dh);

    const grad = ctx.createLinearGradient(0, 355, 0, 460);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(8, 30, 18, 0.82)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 355, 420, 105);

    ctx.fillStyle = '#FFFFFF';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 26px Tajawal, "Segoe UI", sans-serif';
    ctx.fillText(title.slice(0, 22), 210, 422);
  } else {
    const g = ctx.createLinearGradient(0, 0, 420, 460);
    g.addColorStop(0, decor.signGradStart);
    g.addColorStop(1, decor.signGradEnd);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 420, 460);

    ctx.strokeStyle = '#F5D67B';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 392, 432);

    ctx.fillStyle = '#FFFFFF';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 32px Tajawal, "Segoe UI", sans-serif';
    ctx.fillText(title.slice(0, 20), 210, 230);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShelfPriceTagTexture(
  priceText: string,
  title: string,
  decor: DecorThemeSpec
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 104;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(0, 0, 320, 104);
  ctx.fillStyle = decor.awningPrimary;
  ctx.fillRect(0, 0, 320, 34);
  ctx.strokeStyle = '#E7C067';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 314, 98);

  ctx.fillStyle = '#FFFFFF';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 18px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(title.slice(0, 20), 160, 18);

  ctx.fillStyle = '#0D5229';
  ctx.font = '900 30px Inter, "Segoe UI", sans-serif';
  ctx.fillText(priceText, 160, 69);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Rounded Dark-Emerald Gold-Trimmed Wall Section Sign (Matches "منتجات طبيعية" & "هدايا وتذكارات" in mockup!) */
function createRoundedWallPlacardTexture(
  label: string,
  count: number,
  decor: DecorThemeSpec
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 560;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 560, 128);

  drawRoundedRectPath(ctx, 8, 8, 544, 112, 32);
  ctx.fillStyle = decor.awningPrimary;
  ctx.fill();
  ctx.strokeStyle = '#F5D67B';
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 42px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(count > 0 ? `${label} (${count})` : label, 280, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * SIGNATURE ARCHITECTURAL 3D BOUTIQUE SHOWROOM (Matching User's Luxury Mockup!):
 * - Clean 2-Row White & Emerald Boutique Header Bar + Category/Shelf Pills + "عودة إلى المتاجر"
 * - Warm Cream-Gold Marble Floor, Burgundy-Gold Velvet Carpet, 4 Tall Marble Columns with Gold Rings
 * - Curved Forest-Green Portal with Glowing Gold Cornice + Panoramic Rounded Fascia Signboard
 * - Cream-White Glowing Back Feature Wall behind Reception Desk + Interactive 3D Shopkeeper Avatar
 * - Circular Emerald-Marble Center Island with Dual Top & Bottom Glowing Gold LED Halos
 * - Warm Backlit Light-Oak Multi-Tier Shelves, White Ceramic Potted Plants & Clickable Walk-to-Shelf Inspector
 * - Floating Right Zoom+/Zoom-/Fullscreen Stack + Bottom-Left "عرض ثلاثي الأبعاد 360°" + Bottom-Right "إضافة إلى السلة"
 */
export const StoreVirtualShopfront: React.FC<StoreVirtualShopfrontProps> = ({
  store,
  products,
  cartCount = 0,
  onOpenCart,
  onAddToCart,
  onBuyNow,
  onInquireProduct: _onInquireProduct,
  onInspectProduct,
  onOpenHelp,
  onBackToStores,
}) => {
  const navigate = useNavigate();
  const mountRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const [activePreset, setActivePreset] = useState<CameraPresetId>('walk_in');
  const [focusedShelf, setFocusedShelf] = useState<ShelfSlotType | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [chatOpenInsideShop, setChatOpenInsideShop] = useState(false);
  const [chatContextProduct, setChatContextProduct] = useState<StoreProduct | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [webglError, setWebglError] = useState(false);

  const showroom = useMemo(() => resolveStoreShowroom3D(store), [store]);
  const {
    config,
    sizeSpec,
    decor,
    ownerAvatarUrl,
    ownerDisplayName,
    ownerGreeting,
    totalShelfCapacity,
  } = showroom;

  const isClothingDecor = decor.id === 'clothing_boutique';
  const isTechDecor = decor.id === 'electronics_tech';
  const isOfficeDecor = decor.id === 'real_estate_office';

  const displayProducts = useMemo(
    () => products.slice(0, Math.min(totalShelfCapacity, sizeSpec.maxProducts)),
    [products, totalShelfCapacity, sizeSpec.maxProducts]
  );

  // Sync selectedProduct live when real-time stock updates arrive!
  useEffect(() => {
    if (!selectedProduct) return;
    const latest = products.find((p) => p.id === selectedProduct.id);
    if (
      latest &&
      (latest.quantity !== selectedProduct.quantity ||
        latest.availability_status !== selectedProduct.availability_status)
    ) {
      setSelectedProduct(latest);
    }
  }, [products, selectedProduct]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return displayProducts
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [displayProducts, searchQuery]);

  // Deterministic slot assignment shared between 3D engine & Shelf Inspector UI
  const { slotAssignments, productsByShelf } = useMemo(() => {
    const bays = config.shelves_per_wall;
    const upperTierCount = Math.max(1, config.shelf_tiers - 1);
    const maxPerSlot: Record<ShelfSlotType, number> = {
      window_display: 2,
      center_island: 3,
      right_lower: bays,
      right_upper: bays * upperTierCount,
      left_lower: bays,
      left_upper: bays * upperTierCount,
    };
    const usage: Record<ShelfSlotType, number> = {
      window_display: 0,
      center_island: 0,
      right_lower: 0,
      right_upper: 0,
      left_lower: 0,
      left_upper: 0,
    };
    const slotOrder: ShelfSlotType[] = [
      'left_lower',
      'right_lower',
      'center_island',
      'left_upper',
      'right_upper',
      'window_display',
    ];
    const byShelf: Record<ShelfSlotType, StoreProduct[]> = {
      window_display: [],
      center_island: [],
      right_lower: [],
      right_upper: [],
      left_lower: [],
      left_upper: [],
    };
    const assignments: Array<{
      product: StoreProduct;
      slot: ShelfSlotType;
      indexInSlot: number;
    }> = [];

    displayProducts.forEach((prod) => {
      const preferred = prod.shelf_slot ?? null;
      let chosen: ShelfSlotType | null = null;
      if (preferred && usage[preferred] < maxPerSlot[preferred]) {
        chosen = preferred;
      } else {
        for (const fb of slotOrder) {
          if (usage[fb] < maxPerSlot[fb]) {
            chosen = fb;
            break;
          }
        }
      }
      if (!chosen) return;
      const idx = usage[chosen];
      usage[chosen] = idx + 1;
      byShelf[chosen].push(prod);
      assignments.push({ product: prod, slot: chosen, indexInSlot: idx });
    });

    return { slotAssignments: assignments, productsByShelf: byShelf };
  }, [displayProducts, config.shelf_tiers, config.shelves_per_wall]);

  const cameraPresets = useMemo<
    Record<
      CameraPresetId,
      { label: string; pos: [number, number, number]; target: [number, number, number] }
    >
  >(() => {
    const hw = sizeSpec.halfW;
    const dh = sizeSpec.depthHalf;
    return {
      // Exact iconic centered boutique entrance hero shot showing FULL rooftop signboard + full interior!
      walk_in: {
        label: 'الواجهة الرئيسية',
        pos: [0, 2.68, dh + Math.max(6.8, sizeSpec.ceilingH * 1.52)],
        target: [0, sizeSpec.ceilingH * 0.56, 0.2],
      },
      overview: {
        label: 'جولة 360°',
        pos: [hw * 0.48, sizeSpec.ceilingH * 0.68, dh + 2.5],
        target: [0, 1.55, -0.5],
      },
      window: {
        label: 'الواجهة',
        pos: [0, 2.0, dh + 4.3],
        target: [0, 1.7, dh - 0.5],
      },
      right_shelf: {
        label: 'القسم الأيمن',
        pos: [hw - 3.6, 1.82, -0.2],
        target: [hw - 0.45, 1.65, -0.35],
      },
      left_shelf: {
        label: 'القسم الأيسر',
        pos: [-hw + 3.6, 1.82, -0.2],
        target: [-hw + 0.45, 1.65, -0.35],
      },
      owner_chat: {
        label: 'البائع والكاشير',
        pos: [0.35, 1.84, -dh + 3.9],
        target: [-0.2, 1.68, -dh + 1.0],
      },
    };
  }, [sizeSpec]);

  const shelfFocusCameras = useMemo<
    Record<
      ShelfSlotType,
      { pos: [number, number, number]; target: [number, number, number] }
    >
  >(() => {
    const hw = sizeSpec.halfW;
    const dh = sizeSpec.depthHalf;
    const ch = sizeSpec.ceilingH;
    return {
      window_display: {
        pos: [0, 1.75, dh + 3.1],
        target: [0, 1.25, dh - 0.7],
      },
      center_island: {
        pos: [0, 2.02, dh * 0.14 + 2.85],
        target: [0, 1.25, dh * 0.14],
      },
      right_lower: {
        pos: [hw - 3.15, 1.55, -0.35],
        target: [hw - 0.45, 1.42, -0.35],
      },
      right_upper: {
        pos: [hw - 3.35, Math.min(ch - 1.0, 2.75), -0.35],
        target: [hw - 0.45, Math.min(ch - 1.1, 2.65), -0.35],
      },
      left_lower: {
        pos: [-hw + 3.15, 1.55, -0.35],
        target: [-hw + 0.45, 1.42, -0.35],
      },
      left_upper: {
        pos: [-hw + 3.35, Math.min(ch - 1.0, 2.75), -0.35],
        target: [-hw + 0.45, Math.min(ch - 1.1, 2.65), -0.35],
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

  const productWorldPosRef = useRef<
    Map<string, { pos: THREE.Vector3; normal: THREE.Vector3 }>
  >(new Map());
  const selectedProductIdRef = useRef<string | null>(null);
  selectedProductIdRef.current = selectedProduct?.id ?? null;

  const applyCameraPreset = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    setFocusedShelf(null);
    const p = cameraPresets[presetId];
    targetPresetRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
      lerping: true,
    };
    if (presetId !== 'overview') {
      setAutoRotate(false);
    }
  };

  const walkToShelf = (slot: ShelfSlotType) => {
    setChatOpenInsideShop(false);
    setSelectedProduct(null);
    setFocusedShelf(slot);
    setAutoRotate(false);
    const cam = shelfFocusCameras[slot];
    targetPresetRef.current = {
      pos: new THREE.Vector3(...cam.pos),
      target: new THREE.Vector3(...cam.target),
      lerping: true,
    };
  };

  const walkToProduct = (prod: StoreProduct) => {
    setChatOpenInsideShop(false);
    setSelectedProduct(prod);
    setAutoRotate(false);
    const loc = productWorldPosRef.current.get(prod.id);
    if (loc) {
      const camPos = loc.pos
        .clone()
        .add(loc.normal.clone().multiplyScalar(2.15))
        .add(new THREE.Vector3(0, 0.28, 0));
      targetPresetRef.current = {
        pos: camPos,
        target: loc.pos.clone().add(new THREE.Vector3(0, 0.3, 0)),
        lerping: true,
      };
    }
  };

  const handleZoom = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const offset = cam.position.clone().sub(ctrl.target);
    const dist = offset.length();
    const nextDist = THREE.MathUtils.clamp(dist * factor, 1.5, sizeSpec.depthHalf * 3.1);
    offset.setLength(nextDist);
    targetPresetRef.current = {
      pos: ctrl.target.clone().add(offset),
      target: ctrl.target.clone(),
      lerping: true,
    };
  };

  const openShopkeeperChat = (prod?: StoreProduct | null) => {
    setSelectedProduct(null);
    setFocusedShelf(null);
    setChatContextProduct(prod ?? null);
    setChatOpenInsideShop(true);
    setAutoRotate(false);
    const p = cameraPresets.owner_chat;
    targetPresetRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
      lerping: true,
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let ro: ResizeObserver | null = null;
    let rafId = 0;
    let cleanupListeners: (() => void) | null = null;
    let sceneCancelled = false;

    productWorldPosRef.current.clear();

    try {
      const isLowEndDevice =
        typeof navigator !== 'undefined' &&
        (navigator.hardwareConcurrency || 4) <= 4 &&
        window.innerWidth < 768;

      renderer = new THREE.WebGLRenderer({
        antialias: !isLowEndDevice,
        alpha: false,
        powerPreference: isLowEndDevice ? 'default' : 'high-performance',
      });

      const width = container.clientWidth || 960;
      const height = container.clientHeight || 540;
      renderer.setSize(width, height);
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, isLowEndDevice ? 1.25 : 2)
      );
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const hw = sizeSpec.halfW;
      const dh = sizeSpec.depthHalf;
      const ch = sizeSpec.ceilingH;
      const roomW = hw * 2;
      const roomD = dh * 2;

      // 1. Warm Luxury Gallery Atmosphere (No cold blue void — warm sunlit architectural hall!)
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#EAE4D8');
      scene.fog = new THREE.Fog('#EFEAE0', roomD * 2.2, roomD * 4.8);

      const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 110);
      camera.position.set(...cameraPresets.walk_in.pos);
      cameraRef.current = camera;

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...cameraPresets.walk_in.target);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;
      controls.minPolarAngle = 0.22;
      controls.minDistance = 1.4;
      controls.maxDistance = Math.max(17, roomD * 2.1);
      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 0.45;
      controlsRef.current = controls;

      const stopLerp = () => {
        targetPresetRef.current.lerping = false;
      };
      controls.addEventListener('start', stopLerp);

      // 2. Warm Boutique Gallery Lighting (Warm ivory ambient + golden cove glow!)
      scene.add(new THREE.HemisphereLight(0xfffbf2, 0xd9cbb2, 1.25));
      const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.05);
      keyLight.position.set(3.5, ch * 2.1, dh * 2.2);
      keyLight.castShadow = true;
      const shadowRes = isLowEndDevice ? 512 : 1024;
      keyLight.shadow.mapSize.set(shadowRes, shadowRes);
      scene.add(keyLight);

      const warmLightColor = isTechDecor ? 0xd8f3ff : 0xffe8b5;
      const lightZPositions =
        config.shop_size === 'mega'
          ? [-dh * 0.58, 0, dh * 0.52]
          : [-dh * 0.42, dh * 0.32];
      lightZPositions.forEach((lz) => {
        [-hw * 0.52, 0, hw * 0.52].forEach((lx) => {
          const pt = new THREE.PointLight(warmLightColor, 10.5, roomW * 1.4);
          pt.position.set(lx, ch - 0.48, lz);
          scene.add(pt);
        });
      });

      // 3. Signature Luxury Materials matching Mockup
      const floorMat = new THREE.MeshStandardMaterial({
        map: createLuxuryFloorTexture(decor, config.shop_size === 'mega' ? 6 : 4),
        roughness: 0.14,
        metalness: 0.1,
      });
      const creamWallMat = new THREE.MeshStandardMaterial({
        color: '#FAF6EE',
        roughness: 0.78,
      });
      const emeraldMat = new THREE.MeshStandardMaterial({
        color: decor.backWallColor,
        roughness: 0.36,
        metalness: 0.12,
      });
      const oakShelfMat = new THREE.MeshStandardMaterial({
        color: '#D8B17D',
        roughness: 0.42,
        metalness: 0.05,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: '#E5BD59',
        roughness: 0.22,
        metalness: 0.82,
      });
      const whiteMarbleMat = new THREE.MeshStandardMaterial({
        color: '#FDFBF7',
        roughness: 0.16,
        metalness: 0.08,
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: '#E0F7FA',
        transparent: true,
        opacity: 0.2,
        roughness: 0.06,
        metalness: 0.1,
      });
      const warmLedMat = new THREE.MeshBasicMaterial({
        color: isTechDecor ? '#7DD3FC' : '#FFF1C2',
      });

      // Clickable registries
      const clickableProductMeshes: THREE.Object3D[] = [];
      const meshToProduct = new Map<THREE.Object3D, StoreProduct>();
      const clickableShelfMeshes: THREE.Object3D[] = [];
      const meshToShelf = new Map<THREE.Object3D, ShelfSlotType>();
      const clickableOwnerMeshes: THREE.Object3D[] = [];

      const registerShelfClickable = (mesh: THREE.Object3D, slot: ShelfSlotType) => {
        clickableShelfMeshes.push(mesh);
        meshToShelf.set(mesh, slot);
      };

      // 4. Veined Cream Marble Floor & Velvet Crimson-Gold Entrance Carpet (Matches Mockup!)
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(roomW + 10, roomD + 14),
        floorMat
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const carpetColor =
        decor.id === 'electronics_tech'
          ? '#0E4C75'
          : decor.id === 'real_estate_office'
          ? '#163854'
          : '#8B1E2E'; // Rich Royal Velvet Crimson Carpet matching the user's mockup!
      const carpetLen = roomD * 0.72;
      const carpet = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.018, carpetLen),
        new THREE.MeshStandardMaterial({ color: carpetColor, roughness: 0.92 })
      );
      carpet.position.set(0, 0.01, dh * 0.45);
      carpet.receiveShadow = true;
      scene.add(carpet);

      [-1.18, 1.18].forEach((cx) => {
        const border = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.022, carpetLen),
          goldMat
        );
        border.position.set(cx, 0.012, dh * 0.45);
        scene.add(border);
      });

      // 5. Back Emerald Wall, Warm Backlit Side Walls, Sculpted Cove Ceiling & Gold Downlights
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 0.4, ch, 0.28),
        emeraldMat
      );
      backWall.position.set(0, ch / 2, -dh);
      backWall.receiveShadow = true;
      scene.add(backWall);

      [-hw, hw].forEach((xPos) => {
        const sideWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, ch, roomD + 0.3),
          creamWallMat
        );
        sideWall.position.set(xPos, ch / 2, 0);
        sideWall.receiveShadow = true;
        scene.add(sideWall);

        // Warm backlit vertical cove glow strip along side wall top
        const coveGlow = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.06, roomD - 0.6),
          warmLedMat
        );
        coveGlow.position.set(xPos + (xPos > 0 ? -0.18 : 0.18), ch - 0.16, 0);
        scene.add(coveGlow);
      });

      // Recessed Cream Ceiling with Glowing Golden Cove Trim
      const ceiling = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 1.2, 0.24, roomD + 1.4),
        new THREE.MeshStandardMaterial({ color: '#F9F6F0', roughness: 0.88 })
      );
      ceiling.position.set(0, ch, 0.2);
      scene.add(ceiling);

      [-hw * 0.52, 0, hw * 0.52].forEach((lx) => {
        lightZPositions.forEach((lz) => {
          const rim = new THREE.Mesh(
            new THREE.CylinderGeometry(0.21, 0.24, 0.09, 18),
            goldMat
          );
          rim.position.set(lx, ch - 0.13, lz);
          scene.add(rim);
          const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.16, 18), warmLedMat);
          bulb.rotation.x = Math.PI / 2;
          bulb.position.set(lx, ch - 0.18, lz);
          scene.add(bulb);
        });
      });

      // 6. SIGNATURE 4 TALL WHITE MARBLE INTERIOR COLUMNS WITH GOLD RINGS (Exactly Like Mockup!)
      const colXs = [-hw * 0.56, -hw * 0.34, hw * 0.34, hw * 0.56];
      colXs.forEach((cx, idx) => {
        const cz = idx === 1 || idx === 2 ? -dh + 1.15 : -dh + 2.35;
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.21, 0.23, ch, 24),
          whiteMarbleMat
        );
        col.position.set(cx, ch / 2, cz);
        col.castShadow = true;
        scene.add(col);

        // Lower & Upper Gold Rings
        [0.42, ch - 0.26].forEach((ry) => {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.235, 0.032, 10, 26),
            goldMat
          );
          ring.rotation.x = Math.PI / 2;
          ring.position.set(cx, ry, cz);
          scene.add(ring);
        });
      });

      // 7. SIGNATURE FOREST-GREEN ARCHITECTURAL ENTRANCE PORTAL & GLOWING GOLDEN CORNICE (Matches Mockup!)
      [-hw - 0.1, hw + 0.1].forEach((px) => {
        const frontPillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, ch + 0.4, 0.56),
          emeraldMat
        );
        frontPillar.position.set(px, (ch + 0.4) / 2, dh + 0.18);
        frontPillar.castShadow = true;
        scene.add(frontPillar);

        // Cream inner trim along entrance frame
        const creamTrim = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, ch, 0.62),
          whiteMarbleMat
        );
        creamTrim.position.set(px + (px > 0 ? -0.34 : 0.34), ch / 2, dh + 0.18);
        scene.add(creamTrim);
      });

      // Continuous Deep Emerald Canopy Beam + Warm Golden LED Under-Glow Tube across the entire front!
      const canopyBeam = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 1.2, 0.34, 0.85),
        emeraldMat
      );
      canopyBeam.position.set(0, ch - 0.12, dh + 0.32);
      canopyBeam.castShadow = true;
      scene.add(canopyBeam);

      const canopyGlowTube = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 1.15, 0.08, 0.88),
        warmLedMat
      );
      canopyGlowTube.position.set(0, ch - 0.32, dh + 0.32);
      scene.add(canopyGlowTube);

      // Low sleek marble-topped front showcase curbs flanking the velvet carpet (matches mockup!)
      const curbWidth = Math.max(2.6, hw - 1.65);
      const curbCenterX = 1.45 + curbWidth / 2;
      [-curbCenterX, curbCenterX].forEach((cx) => {
        const curbBase = new THREE.Mesh(
          new THREE.BoxGeometry(curbWidth, 0.24, 0.92),
          emeraldMat
        );
        curbBase.position.set(cx, 0.12, dh - 0.18);
        scene.add(curbBase);
        registerShelfClickable(curbBase, 'window_display');

        const curbTop = new THREE.Mesh(
          new THREE.BoxGeometry(curbWidth + 0.08, 0.07, 0.98),
          whiteMarbleMat
        );
        curbTop.position.set(cx, 0.275, dh - 0.18);
        scene.add(curbTop);
        registerShelfClickable(curbTop, 'window_display');
      });

      // 8. PANORAMIC ROUNDED ILLUMINATED SIGNBOARD RESTING CLEANLY ON TOP OF THE ROOF CANOPY!
      const signSubtitle =
        store.description?.slice(0, 42) ||
        `${BUSINESS_TYPE_LABELS[store.business_type]} • ${store.region?.name_ar ?? 'جزيرة سقطرى'}`;

      const fasciaMat = new THREE.MeshBasicMaterial({
        map: createPanoramicFasciaTexture(store.name, signSubtitle, decor),
        transparent: true,
      });
      const fasciaW = Math.min(7.8, roomW * 0.68);
      const fasciaH = Math.min(1.32, fasciaW * 0.185);
      // canopyBeam top sits at ch + 0.05 -> rest signboard cleanly right on top of the roof!
      const roofTopY = ch + 0.06;
      const fasciaCenterY = roofTopY + fasciaH / 2 + 0.06;
      const fasciaZ = dh + 0.36;

      // Sleek mounting base & gold pedestals securing the signboard cleanly to the roof canopy
      const signMountPlinth = new THREE.Mesh(
        new THREE.BoxGeometry(fasciaW * 0.88, 0.08, 0.32),
        emeraldMat
      );
      signMountPlinth.position.set(0, roofTopY + 0.03, fasciaZ);
      scene.add(signMountPlinth);

      // Backing dark emerald cabinet box sitting right on top of the roof
      const fasciaBacking = new THREE.Mesh(
        new THREE.BoxGeometry(fasciaW + 0.14, fasciaH + 0.1, 0.22),
        emeraldMat
      );
      fasciaBacking.position.set(0, fasciaCenterY, fasciaZ);
      fasciaBacking.castShadow = true;
      scene.add(fasciaBacking);

      // Illuminated front fascia face flush on the cabinet
      const fasciaBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(fasciaW, fasciaH),
        fasciaMat
      );
      fasciaBoard.position.set(0, fasciaCenterY, fasciaZ + 0.125);
      scene.add(fasciaBoard);

      // Cream-White Back Feature Wall Panel with Golden Halo (EXACTLY like mockup!)
      const backFeatureMat = new THREE.MeshBasicMaterial({
        map: createBackFeatureWallTexture(store.name, signSubtitle, decor),
        transparent: true,
      });
      const backPanelW = Math.min(5.2, roomW * 0.44);
      const backFeaturePanel = new THREE.Mesh(
        new THREE.PlaneGeometry(backPanelW, backPanelW * 0.62),
        backFeatureMat
      );
      backFeaturePanel.position.set(0, ch * 0.56, -dh + 0.2);
      scene.add(backFeaturePanel);

      // Dynamically load BOTH real Store Logo AND Scenic Socotra Dragon's Blood Tree into Signboards!
      let loadedLogoImg: HTMLImageElement | undefined;
      let loadedScenicImg: HTMLImageElement | undefined;
      const refreshSignboards = () => {
        fasciaMat.map = createPanoramicFasciaTexture(
          store.name,
          signSubtitle,
          decor,
          loadedLogoImg,
          loadedScenicImg
        );
        fasciaMat.needsUpdate = true;

        backFeatureMat.map = createBackFeatureWallTexture(
          store.name,
          signSubtitle,
          decor,
          loadedLogoImg
        );
        backFeatureMat.needsUpdate = true;
      };

      const scenicLoader = new Image();
      scenicLoader.crossOrigin = 'anonymous';
      scenicLoader.onload = () => {
        loadedScenicImg = scenicLoader;
        refreshSignboards();
      };
      scenicLoader.src = '/sections/socotra-banner.jpg';

      const logoSource = store.logo_url || '/socotra-logo.jpg';
      const logoLoader = new Image();
      logoLoader.crossOrigin = 'anonymous';
      logoLoader.onload = () => {
        loadedLogoImg = logoLoader;
        refreshSignboards();
      };
      logoLoader.src = logoSource;

      // 9. Luxury Reception / Cashier Desk + Interactive 3D Shopkeeper Avatar
      const counterZ = -dh + 1.5;
      const counterBase = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 1.02, 0.88),
        emeraldMat
      );
      counterBase.position.set(0, 0.51, counterZ);
      counterBase.castShadow = true;
      scene.add(counterBase);

      const counterTop = new THREE.Mesh(
        new THREE.BoxGeometry(3.54, 0.08, 1.0),
        whiteMarbleMat
      );
      counterTop.position.set(0, 1.05, counterZ);
      scene.add(counterTop);

      const counterLed = new THREE.Mesh(
        new THREE.BoxGeometry(3.44, 0.05, 0.92),
        warmLedMat
      );
      counterLed.position.set(0, 0.96, counterZ);
      scene.add(counterLed);

      // POS Monitor on Reception Desk
      const posStand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), goldMat);
      posStand.position.set(0.95, 1.2, counterZ);
      scene.add(posStand);
      const posScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.36, 0.05),
        new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.3 })
      );
      posScreen.position.set(0.95, 1.44, counterZ);
      posScreen.rotation.y = -0.22;
      scene.add(posScreen);

      let ownerAvatarGroup: THREE.Group | null = null;
      let speechBubbleMesh: THREE.Mesh | null = null;

      if (config.show_owner_avatar) {
        ownerAvatarGroup = new THREE.Group();
        ownerAvatarGroup.position.set(-0.35, 0, counterZ - 0.65);

        const torso = new THREE.Mesh(
          new THREE.CylinderGeometry(0.29, 0.39, 1.08, 20),
          emeraldMat
        );
        torso.position.set(0, 0.94, 0);
        torso.castShadow = true;
        ownerAvatarGroup.add(torso);

        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.19, 0.22, 16),
          whiteMarbleMat
        );
        collar.position.set(0, 1.42, 0.14);
        ownerAvatarGroup.add(collar);

        const portraitMat = new THREE.MeshBasicMaterial({
          map: createOwnerPortraitTexture(ownerDisplayName, '#E5BD59'),
          transparent: true,
        });
        const portraitBacking = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.38, 0.07, 32),
          goldMat
        );
        portraitBacking.rotation.x = Math.PI / 2;
        portraitBacking.position.set(0, 1.86, 0.02);
        ownerAvatarGroup.add(portraitBacking);

        const portraitFace = new THREE.Mesh(
          new THREE.CircleGeometry(0.36, 32),
          portraitMat
        );
        portraitFace.position.set(0, 1.86, 0.065);
        ownerAvatarGroup.add(portraitFace);

        speechBubbleMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.78, 0.52),
          new THREE.MeshBasicMaterial({
            map: createSpeechBubbleTexture(ownerDisplayName, '#E5BD59'),
            transparent: true,
          })
        );
        speechBubbleMesh.position.set(0, 2.52, 0.1);
        ownerAvatarGroup.add(speechBubbleMesh);

        if (ownerAvatarUrl) {
          const avImg = new Image();
          avImg.crossOrigin = 'anonymous';
          avImg.onload = () => {
            portraitMat.map = createOwnerPortraitTexture(
              ownerDisplayName,
              '#E5BD59',
              avImg
            );
            portraitMat.needsUpdate = true;
          };
          avImg.src = ownerAvatarUrl;
        }

        scene.add(ownerAvatarGroup);
        clickableOwnerMeshes.push(torso, portraitBacking, portraitFace, speechBubbleMesh);
      }

      // 10. CIRCULAR EMERALD-MARBLE CENTER ISLAND WITH DUAL GLOWING GOLD LED HALO RINGS (Matches Mockup!)
      const islandRadius = config.shop_size === 'mega' ? 1.65 : 1.32;
      const islandZ = dh * 0.14;
      const islandBase = new THREE.Mesh(
        new THREE.CylinderGeometry(islandRadius, islandRadius + 0.06, 0.78, 36),
        emeraldMat
      );
      islandBase.position.set(0, 0.42, islandZ);
      islandBase.castShadow = true;
      islandBase.receiveShadow = true;
      scene.add(islandBase);
      registerShelfClickable(islandBase, 'center_island');

      const islandTop = new THREE.Mesh(
        new THREE.CylinderGeometry(islandRadius + 0.12, islandRadius + 0.1, 0.1, 36),
        whiteMarbleMat
      );
      islandTop.position.set(0, 0.86, islandZ);
      scene.add(islandTop);
      registerShelfClickable(islandTop, 'center_island');

      // Bottom & Top Glowing Warm-Gold LED Rings on the Circular Island (Signature Mockup Touch!)
      [0.05, 0.81].forEach((ry) => {
        const haloRing = new THREE.Mesh(
          new THREE.TorusGeometry(islandRadius + 0.08, 0.036, 12, 48),
          warmLedMat
        );
        haloRing.rotation.x = Math.PI / 2;
        haloRing.position.set(0, ry, islandZ);
        scene.add(haloRing);
      });

      // 11. WARM BACKLIT LIGHT-OAK MULTI-TIER WALL SHELVES + EMERALD BASE PLINTHS + ROUNDED SECTION SIGNS!
      const wallShelfLength = roomD - 2.6;
      const shelfCenterZ = -0.25;
      const tierCount = config.shelf_tiers;
      const minTierY = isClothingDecor ? 2.15 : 1.02;
      const maxTierY = Math.min(ch - 1.15, 3.25);
      const tierHeights: number[] = [];

      if (isClothingDecor) {
        tierHeights.push(2.15);
        for (let t = 1; t < tierCount; t++) {
          const frac = t / Math.max(1, tierCount - 1);
          tierHeights.push(2.55 + frac * Math.max(0.65, maxTierY - 2.55));
        }
      } else {
        for (let t = 0; t < tierCount; t++) {
          const frac = t / (tierCount - 1);
          tierHeights.push(minTierY + frac * (maxTierY - minTierY));
        }
      }

      const shelfXOffset = hw - 0.56;
      const sides: Array<{ sx: number; isRight: boolean }> = [
        { sx: shelfXOffset, isRight: true },
        { sx: -shelfXOffset, isRight: false },
      ];

      sides.forEach(({ sx, isRight }) => {
        // Deep Emerald Kick-Base Plinth + Cream Marble Shelf Deck (Exactly like mockup!)
        const baseKick = new THREE.Mesh(
          new THREE.BoxGeometry(0.98, 0.28, wallShelfLength + 0.2),
          emeraldMat
        );
        baseKick.position.set(sx, 0.14, shelfCenterZ);
        scene.add(baseKick);
        registerShelfClickable(baseKick, isRight ? 'right_lower' : 'left_lower');

        const baseDeck = new THREE.Mesh(
          new THREE.BoxGeometry(1.02, 0.07, wallShelfLength + 0.24),
          oakShelfMat
        );
        baseDeck.position.set(sx, 0.31, shelfCenterZ);
        scene.add(baseDeck);

        // Warm backlit accent panel behind the oak shelves
        const backGlowPanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, ch - 1.05, wallShelfLength),
          new THREE.MeshStandardMaterial({
            color: '#FFF9EC',
            emissive: '#FFE8B0',
            emissiveIntensity: 0.28,
            roughness: 0.9,
          })
        );
        backGlowPanel.position.set(
          sx + (isRight ? 0.44 : -0.44),
          (ch - 0.6) / 2,
          shelfCenterZ
        );
        scene.add(backGlowPanel);

        // Vertical sleek gold-oak dividers
        const postCount = config.shelves_per_wall + 1;
        for (let i = 0; i < postCount; i++) {
          const pz =
            shelfCenterZ -
            wallShelfLength / 2 +
            (i / Math.max(1, postCount - 1)) * wallShelfLength;
          const post = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, ch - 1.0, 0.06),
            goldMat
          );
          post.position.set(sx + (isRight ? 0.35 : -0.35), (ch - 0.85) / 2, pz);
          scene.add(post);
        }

        tierHeights.forEach((ty, tierIdx) => {
          const slotKey: ShelfSlotType = isRight
            ? tierIdx === 0
              ? 'right_lower'
              : 'right_upper'
            : tierIdx === 0
            ? 'left_lower'
            : 'left_upper';

          if (isClothingDecor && tierIdx === 0) {
            const rail = new THREE.Mesh(
              new THREE.CylinderGeometry(0.036, 0.036, wallShelfLength, 14),
              goldMat
            );
            rail.rotation.x = Math.PI / 2;
            rail.position.set(sx, ty, shelfCenterZ);
            scene.add(rail);
            registerShelfClickable(rail, slotKey);
          } else {
            const plank = new THREE.Mesh(
              new THREE.BoxGeometry(0.96, 0.085, wallShelfLength + 0.16),
              oakShelfMat
            );
            plank.position.set(sx, ty, shelfCenterZ);
            plank.castShadow = true;
            plank.receiveShadow = true;
            scene.add(plank);
            registerShelfClickable(plank, slotKey);

            const led = new THREE.Mesh(
              new THREE.BoxGeometry(0.055, 0.028, wallShelfLength),
              warmLedMat
            );
            led.position.set(sx + (isRight ? -0.38 : 0.38), ty - 0.055, shelfCenterZ);
            scene.add(led);
          }
        });

        // Rounded Dark-Emerald Gold-Trimmed Wall Section Sign (Matches Mockup!)
        const lowerSlot: ShelfSlotType = isRight ? 'right_lower' : 'left_lower';
        const upperSlot: ShelfSlotType = isRight ? 'right_upper' : 'left_upper';
        const totalOnSide =
          productsByShelf[lowerSlot].length + productsByShelf[upperSlot].length;
        const wallTitle = isClothingDecor
          ? isRight
            ? 'أزياء وملابس'
            : 'تشكيلة البوتيك'
          : isTechDecor
          ? isRight
            ? 'إكسسوارات ذكية'
            : 'أحدث الأجهزة'
          : isRight
          ? 'هدايا وتذكارات'
          : 'منتجات مميزة';
        const placardTex = createRoundedWallPlacardTexture(
          wallTitle,
          totalOnSide,
          decor
        );
        const placard = new THREE.Mesh(
          new THREE.PlaneGeometry(2.05, 0.48),
          new THREE.MeshBasicMaterial({ map: placardTex, transparent: true })
        );
        placard.position.set(
          sx + (isRight ? -0.15 : 0.15),
          ch - 0.65,
          shelfCenterZ + 0.3
        );
        placard.rotation.y = isRight ? -Math.PI / 2 : Math.PI / 2;
        scene.add(placard);
        registerShelfClickable(placard, lowerSlot);
      });

      // 12. White Ceramic Potted Tropical Boutique Plants (Exact Mockup Styling!)
      const addWhiteCeramicPlant = (px: number, pz: number, scale = 1) => {
        const g = new THREE.Group();
        g.position.set(px, 0, pz);
        g.scale.setScalar(scale);

        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.25, 0.62, 20),
          whiteMarbleMat
        );
        pot.position.set(0, 0.31, 0);
        pot.castShadow = true;
        g.add(pot);

        const leafMat = new THREE.MeshStandardMaterial({
          color: '#2B7A3B',
          roughness: 0.62,
        });
        const leafMatLight = new THREE.MeshStandardMaterial({
          color: '#3FA04C',
          roughness: 0.58,
        });

        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          const leaf = new THREE.Mesh(
            new THREE.ConeGeometry(0.14, 0.72, 6),
            i % 2 === 0 ? leafMat : leafMatLight
          );
          leaf.position.set(
            Math.cos(angle) * 0.18,
            0.88 + (i % 3) * 0.1,
            Math.sin(angle) * 0.18
          );
          leaf.rotation.z = Math.cos(angle) * 0.45;
          leaf.rotation.x = Math.sin(angle) * 0.45;
          leaf.castShadow = true;
          g.add(leaf);
        }
        scene.add(g);
      };

      addWhiteCeramicPlant(-hw + 0.82, dh - 0.92, 1.05);
      addWhiteCeramicPlant(hw - 0.82, dh - 0.92, 1.05);
      addWhiteCeramicPlant(-hw + 1.05, -dh + 1.55, 0.95);
      if (!isOfficeDecor) addWhiteCeramicPlant(hw - 1.05, -dh + 1.55, 0.95);

      // 13. FLUSH-MOUNTED REALISTIC MERCHANDISE ENGINE
      const bays = config.shelves_per_wall;
      const bayZs: number[] = [];
      for (let i = 0; i < bays; i++) {
        const usableLen = wallShelfLength - 0.95;
        const frac = i / (bays - 1);
        bayZs.push(shelfCenterZ + usableLen / 2 - frac * usableLen);
      }

      const slotCoords: Record<
        ShelfSlotType,
        Array<{
          surfacePos: [number, number, number];
          rotY: number;
          normal: [number, number, number];
          tierIdx: number;
          isHangingRail: boolean;
        }>
      > = {
        window_display: [
          {
            surfacePos: [-curbCenterX, 0.31, dh - 0.18],
            rotY: 0,
            normal: [0, 0, 1],
            tierIdx: 0,
            isHangingRail: false,
          },
          {
            surfacePos: [curbCenterX, 0.31, dh - 0.18],
            rotY: 0,
            normal: [0, 0, 1],
            tierIdx: 0,
            isHangingRail: false,
          },
        ],
        center_island: [
          {
            surfacePos: [-0.58, 0.91, islandZ - 0.14],
            rotY: 0.3,
            normal: [-0.28, 0, 0.96],
            tierIdx: 0,
            isHangingRail: false,
          },
          {
            surfacePos: [0.58, 0.91, islandZ - 0.14],
            rotY: -0.3,
            normal: [0.28, 0, 0.96],
            tierIdx: 0,
            isHangingRail: false,
          },
          {
            surfacePos: [0, 0.91, islandZ + 0.52],
            rotY: 0,
            normal: [0, 0, 1],
            tierIdx: 0,
            isHangingRail: false,
          },
        ],
        right_lower: [],
        right_upper: [],
        left_lower: [],
        left_upper: [],
      };

      tierHeights.forEach((ty, tierIdx) => {
        const isRail = isClothingDecor && tierIdx === 0;
        const surfaceY = isRail ? ty : ty + 0.043;
        const rightKey: ShelfSlotType = tierIdx === 0 ? 'right_lower' : 'right_upper';
        const leftKey: ShelfSlotType = tierIdx === 0 ? 'left_lower' : 'left_upper';

        bayZs.forEach((bz) => {
          slotCoords[rightKey].push({
            surfacePos: [shelfXOffset - 0.06, surfaceY, bz],
            rotY: -Math.PI / 2,
            normal: [-1, 0, 0],
            tierIdx,
            isHangingRail: isRail,
          });
          slotCoords[leftKey].push({
            surfacePos: [-shelfXOffset + 0.06, surfaceY, bz],
            rotY: Math.PI / 2,
            normal: [1, 0, 0],
            tierIdx,
            isHangingRail: isRail,
          });
        });
      });

      const swayingGarments: THREE.Object3D[] = [];
      const occupiedKeys = new Set<string>();
      const cardScale = bays >= 5 ? 0.84 : 0.92;
      const gltfLoader = new GLTFLoader();

      // Golden glowing selection highlight ring that snaps under the currently clicked product!
      const selectionRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.032, 12, 36),
        new THREE.MeshBasicMaterial({ color: '#FFE066' })
      );
      selectionRing.rotation.x = Math.PI / 2;
      selectionRing.visible = false;
      scene.add(selectionRing);

      slotAssignments.forEach(({ product, slot, indexInSlot }) => {
        const coord = slotCoords[slot]?.[indexInSlot];
        if (!coord) return;
        occupiedKeys.add(`${slot}:${indexInSlot}`);

        const imgUrl =
          product.images?.find((i) => i.is_cover)?.image_url ||
          product.images?.[0]?.image_url ||
          null;
        const priceText = formatPrice(product.price, product.currency);
        const preferredStyle: ProductDisplayStyle = product.display_style ?? 'auto';

        // REAL GLB / glTF 3D PRODUCT MODEL PATH!
        if (product.model_3d_url) {
          const modelGroup = new THREE.Group();
          modelGroup.position.set(...coord.surfacePos);
          const extraRotRad =
            ((Number(product.model_rotation_y) || 0) * Math.PI) / 180;
          modelGroup.rotation.y = coord.rotY + extraRotRad;

          // Subtle luxury plinth + shelf price tag ready immediately while GLB streams in
          const plinth = new THREE.Mesh(
            new THREE.CylinderGeometry(0.32, 0.35, 0.045, 22),
            goldMat
          );
          plinth.position.set(0, 0.022, 0);
          modelGroup.add(plinth);
          clickableProductMeshes.push(plinth);
          meshToProduct.set(plinth, product);

          const shelfTag = new THREE.Mesh(
            new THREE.PlaneGeometry(0.46, 0.14),
            new THREE.MeshBasicMaterial({
              map: createShelfPriceTagTexture(priceText, product.title, decor),
            })
          );
          shelfTag.position.set(0, -0.043, 0.42);
          shelfTag.rotation.x = -0.22;
          modelGroup.add(shelfTag);

          scene.add(modelGroup);

          productWorldPosRef.current.set(product.id, {
            pos: new THREE.Vector3(...coord.surfacePos),
            normal: new THREE.Vector3(...coord.normal),
          });

          const userScale = THREE.MathUtils.clamp(
            Number(product.model_scale) || 1,
            0.35,
            2.4
          );

          gltfLoader.load(
            product.model_3d_url,
            (gltf) => {
              if (sceneCancelled) return;
              const root = gltf.scene;
              const rawBox = new THREE.Box3().setFromObject(root);
              const size = rawBox.getSize(new THREE.Vector3());
              const maxDim = Math.max(size.x, size.y, size.z) || 1;
              const targetSize = 0.68 * cardScale * userScale;
              root.scale.setScalar(targetSize / maxDim);

              const fittedBox = new THREE.Box3().setFromObject(root);
              const center = fittedBox.getCenter(new THREE.Vector3());
              root.position.x -= center.x;
              root.position.z -= center.z;
              root.position.y -= fittedBox.min.y - 0.045;

              root.traverse((child) => {
                if ((child as THREE.Mesh).isMesh) {
                  const m = child as THREE.Mesh;
                  m.castShadow = true;
                  m.receiveShadow = true;
                  clickableProductMeshes.push(m);
                  meshToProduct.set(m, product);
                }
              });
              modelGroup.add(root);
            },
            undefined,
            () => {
              // Silent fallback: keep plinth & price tag clickable if remote GLB fails
            }
          );
          return;
        }

        let effectiveStyle: Exclude<ProductDisplayStyle, 'auto'> = 'shelf_box';
        if (preferredStyle !== 'auto') {
          effectiveStyle = preferredStyle;
        } else if (coord.isHangingRail) {
          effectiveStyle = 'clothing_hanger';
        } else if (isClothingDecor) {
          effectiveStyle =
            slot === 'center_island' || slot === 'window_display'
              ? 'mannequin_stand'
              : 'shelf_box';
        } else if (
          isTechDecor ||
          slot === 'center_island' ||
          slot === 'window_display'
        ) {
          effectiveStyle = 'glass_case';
        }

        if (effectiveStyle === 'clothing_hanger' && !coord.isHangingRail) {
          effectiveStyle = 'mannequin_stand';
        }

        const group = new THREE.Group();
        group.position.set(...coord.surfacePos);
        group.rotation.y = coord.rotY;
        group.scale.setScalar(cardScale);

        const photoFrontMat = new THREE.MeshStandardMaterial({
          map: createRealProductPhotoTexture(product.title, decor),
          roughness: 0.28,
          metalness: 0.04,
        });
        const boxSideMat = new THREE.MeshStandardMaterial({
          color: decor.awningPrimary,
          roughness: 0.42,
          metalness: 0.12,
        });

        let hitTarget: THREE.Mesh;

        if (effectiveStyle === 'clothing_hanger') {
          const hook = new THREE.Mesh(
            new THREE.TorusGeometry(0.055, 0.015, 8, 16, Math.PI),
            goldMat
          );
          hook.position.set(0, -0.02, 0);
          group.add(hook);

          const hLeft = new THREE.Mesh(
            new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8),
            oakShelfMat
          );
          hLeft.position.set(-0.18, -0.13, 0);
          hLeft.rotation.z = 1.24;
          group.add(hLeft);

          const hRight = new THREE.Mesh(
            new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8),
            oakShelfMat
          );
          hRight.position.set(0.18, -0.13, 0);
          hRight.rotation.z = -1.24;
          group.add(hRight);

          const garment = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.9, 0.12), [
            boxSideMat,
            boxSideMat,
            oakShelfMat,
            boxSideMat,
            photoFrontMat,
            photoFrontMat,
          ]);
          garment.position.set(0, -0.64, 0);
          garment.castShadow = true;
          group.add(garment);

          const priceTag = new THREE.Mesh(
            new THREE.PlaneGeometry(0.46, 0.15),
            new THREE.MeshBasicMaterial({
              map: createShelfPriceTagTexture(priceText, product.title, decor),
            })
          );
          priceTag.position.set(0, -1.18, 0.08);
          group.add(priceTag);

          hitTarget = garment;
          swayingGarments.push(group);
        } else if (effectiveStyle === 'mannequin_stand') {
          const base = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.28, 0.06, 18),
            goldMat
          );
          base.position.set(0, 0.03, 0);
          group.add(base);

          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.03, 0.34, 12),
            goldMat
          );
          pole.position.set(0, 0.22, 0);
          group.add(pole);

          const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.84, 0.18), [
            goldMat,
            goldMat,
            goldMat,
            goldMat,
            photoFrontMat,
            boxSideMat,
          ]);
          torso.position.set(0, 0.78, 0);
          torso.castShadow = true;
          group.add(torso);

          const neck = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.1, 0.12, 14),
            goldMat
          );
          neck.position.set(0, 1.26, 0);
          group.add(neck);

          const pricePlaque = new THREE.Mesh(
            new THREE.PlaneGeometry(0.46, 0.15),
            new THREE.MeshBasicMaterial({
              map: createShelfPriceTagTexture(priceText, product.title, decor),
            })
          );
          pricePlaque.position.set(0, 0.14, 0.3);
          pricePlaque.rotation.x = -0.35;
          group.add(pricePlaque);

          hitTarget = torso;
        } else if (effectiveStyle === 'glass_case') {
          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(0.76, 0.07, 0.46),
            goldMat
          );
          plinth.position.set(0, 0.035, 0);
          group.add(plinth);

          const innerProduct = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.68, 0.24), [
            boxSideMat,
            boxSideMat,
            whiteMarbleMat,
            boxSideMat,
            photoFrontMat,
            boxSideMat,
          ]);
          innerProduct.position.set(0, 0.41, 0);
          innerProduct.castShadow = true;
          group.add(innerProduct);

          const vitrine = new THREE.Mesh(
            new THREE.BoxGeometry(0.74, 0.78, 0.44),
            glassMat
          );
          vitrine.position.set(0, 0.46, 0);
          group.add(vitrine);

          const priceTag = new THREE.Mesh(
            new THREE.PlaneGeometry(0.48, 0.15),
            new THREE.MeshBasicMaterial({
              map: createShelfPriceTagTexture(priceText, product.title, decor),
            })
          );
          priceTag.position.set(0, 0.08, 0.28);
          priceTag.rotation.x = -0.35;
          group.add(priceTag);

          hitTarget = innerProduct;
        } else {
          const boxW = 0.56;
          const boxH = 0.64;
          const boxD = 0.26;
          const mainBox = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), [
            boxSideMat,
            boxSideMat,
            whiteMarbleMat,
            boxSideMat,
            photoFrontMat,
            boxSideMat,
          ]);
          mainBox.position.set(0, boxH / 2, 0.08);
          mainBox.castShadow = true;
          mainBox.receiveShadow = true;
          group.add(mainBox);

          if (product.quantity > 1) {
            const backBox = new THREE.Mesh(
              new THREE.BoxGeometry(boxW * 0.96, boxH * 0.96, boxD),
              [boxSideMat, boxSideMat, whiteMarbleMat, boxSideMat, photoFrontMat, boxSideMat]
            );
            backBox.position.set(0.04, (boxH * 0.96) / 2, -0.2);
            backBox.castShadow = true;
            group.add(backBox);
          }

          const shelfTag = new THREE.Mesh(
            new THREE.PlaneGeometry(0.48, 0.15),
            new THREE.MeshBasicMaterial({
              map: createShelfPriceTagTexture(priceText, product.title, decor),
            })
          );
          shelfTag.position.set(0, -0.043, 0.44);
          shelfTag.rotation.x = -0.22;
          group.add(shelfTag);

          hitTarget = mainBox;
        }

        scene.add(group);
        clickableProductMeshes.push(hitTarget);
        meshToProduct.set(hitTarget, product);

        productWorldPosRef.current.set(product.id, {
          pos: new THREE.Vector3(...coord.surfacePos),
          normal: new THREE.Vector3(...coord.normal),
        });

        if (imgUrl) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            photoFrontMat.map = createRealProductPhotoTexture(product.title, decor, img);
            photoFrontMat.needsUpdate = true;
          };
          img.src = imgUrl;
        }
      });

      // 14. Subtle Neat Boutique Display Props on Unoccupied Bays (warm amber jars / ivory gift bags / folded apparel)
      const amberMat = new THREE.MeshStandardMaterial({
        color: '#D9821E',
        roughness: 0.18,
        metalness: 0.12,
      });
      const creamBagMat = new THREE.MeshStandardMaterial({
        color: '#F5EFE3',
        roughness: 0.72,
      });
      (['right_lower', 'left_lower', 'right_upper', 'left_upper'] as ShelfSlotType[]).forEach(
        (slotKey) => {
          const coords = slotCoords[slotKey];
          coords.forEach((coord, idx) => {
            if (occupiedKeys.has(`${slotKey}:${idx}`)) return;
            if (coord.isHangingRail) {
              const foldGroup = new THREE.Group();
              foldGroup.position.set(coord.surfacePos[0], 0.35, coord.surfacePos[2]);
              foldGroup.rotation.y = coord.rotY;
              for (let s = 0; s < 3; s++) {
                const folded = new THREE.Mesh(
                  new THREE.BoxGeometry(0.46, 0.075, 0.34),
                  s % 2 === 0 ? creamBagMat : oakShelfMat
                );
                folded.position.set(0, 0.04 + s * 0.08, 0);
                foldGroup.add(folded);
                registerShelfClickable(folded, slotKey);
              }
              scene.add(foldGroup);
            } else {
              // Pair of minimalist golden-capped boutique jars / luxury boxes
              [-0.14, 0.14].forEach((ox) => {
                const jar = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.11, 0.11, 0.24, 16),
                  idx % 2 === 0 ? amberMat : creamBagMat
                );
                jar.position.set(
                  coord.surfacePos[0],
                  coord.surfacePos[1] + 0.12,
                  coord.surfacePos[2] + ox
                );
                jar.castShadow = true;
                scene.add(jar);
                registerShelfClickable(jar, slotKey);

                const lid = new THREE.Mesh(
                  new THREE.CylinderGeometry(0.095, 0.095, 0.05, 16),
                  goldMat
                );
                lid.position.set(
                  coord.surfacePos[0],
                  coord.surfacePos[1] + 0.26,
                  coord.surfacePos[2] + ox
                );
                scene.add(lid);
              });
            }
          });
        }
      );

      // 15. Raycasting (Shopkeeper -> Live Chat | Product -> Focus & Buy | Shelf -> Walk-to-Shelf!)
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

        if (clickableOwnerMeshes.length > 0) {
          const ownerHits = raycaster.intersectObjects(clickableOwnerMeshes, false);
          if (ownerHits.length > 0) {
            openShopkeeperChat(null);
            return;
          }
        }

        const prodHits = raycaster.intersectObjects(clickableProductMeshes, false);
        if (prodHits.length > 0) {
          const prod = meshToProduct.get(prodHits[0].object);
          if (prod) {
            walkToProduct(prod);
            return;
          }
        }

        const shelfHits = raycaster.intersectObjects(clickableShelfMeshes, false);
        if (shelfHits.length > 0) {
          const slot = meshToShelf.get(shelfHits[0].object);
          if (slot) {
            walkToShelf(slot);
          }
        }
      };

      activeRenderer.domElement.addEventListener('pointerdown', onPointerDown);
      activeRenderer.domElement.addEventListener('pointerup', onPointerUp);

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || 960;
        const h = container.clientHeight || 540;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        activeRenderer.setSize(w, h);
      };
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(handleResize);
        ro.observe(container);
      }

      const clock = new THREE.Clock();
      const animate = () => {
        rafId = window.requestAnimationFrame(animate);
        const t = clock.getElapsedTime();

        activeControls.autoRotate =
          autoRotateRef.current && !targetPresetRef.current.lerping;

        if (targetPresetRef.current.lerping) {
          camera.position.lerp(targetPresetRef.current.pos, 0.085);
          activeControls.target.lerp(targetPresetRef.current.target, 0.085);
          if (
            camera.position.distanceTo(targetPresetRef.current.pos) < 0.05 &&
            activeControls.target.distanceTo(targetPresetRef.current.target) < 0.05
          ) {
            targetPresetRef.current.lerping = false;
          }
        }

        swayingGarments.forEach((g, idx) => {
          g.rotation.z = Math.sin(t * 1.3 + idx * 1.1) * 0.018;
        });

        if (ownerAvatarGroup) {
          ownerAvatarGroup.position.y = Math.sin(t * 1.8) * 0.025;
          ownerAvatarGroup.rotation.y = Math.sin(t * 0.9) * 0.07;
        }
        if (speechBubbleMesh) {
          speechBubbleMesh.position.y = 2.52 + Math.sin(t * 2.5) * 0.035;
        }

        // Highlight selected product with pulsing golden ring!
        const selId = selectedProductIdRef.current;
        if (selId && productWorldPosRef.current.has(selId)) {
          const loc = productWorldPosRef.current.get(selId)!;
          selectionRing.visible = true;
          selectionRing.position.set(loc.pos.x, loc.pos.y + 0.06, loc.pos.z);
          const pulse = 1 + Math.sin(t * 4.5) * 0.08;
          selectionRing.scale.set(pulse, pulse, 1);
        } else {
          selectionRing.visible = false;
        }

        activeControls.update();
        activeRenderer.render(scene, camera);
      };
      animate();

      cleanupListeners = () => {
        sceneCancelled = true;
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
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, [
    store.id,
    store.name,
    store.description,
    store.business_type,
    store.region?.name_ar,
    store.logo_url,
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
    slotAssignments,
    productsByShelf,
    isClothingDecor,
    isTechDecor,
    isOfficeDecor,
  ]);

  const focusedShelfProducts = focusedShelf ? productsByShelf[focusedShelf] : [];

  const handlePrimaryCartButton = () => {
    if (
      selectedProduct &&
      selectedProduct.quantity > 0 &&
      selectedProduct.availability_status !== 'out_of_stock'
    ) {
      onAddToCart(selectedProduct);
      return;
    }
    if (onOpenCart) {
      onOpenCart();
      return;
    }
    if (displayProducts.length > 0) {
      walkToShelf('left_lower');
    }
  };

  return (
    <section
      dir="rtl"
      className={
        isExpanded
          ? 'fixed inset-0 z-[95] flex flex-col bg-[#F5F2EB]'
          : 'overflow-hidden rounded-[28px] border border-[#DCE8DF] bg-white shadow-[0_20px_54px_rgba(12,68,34,0.14)]'
      }
    >
      {/* ROW 1: SIGNATURE LUXURY WHITE BOUTIQUE HEADER BAR (Exact Mockup Architecture!) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF3EE] bg-white px-4 py-3 sm:px-6">
        {/* Right: Emerald Home Circle + Store Name & Tagline */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => applyCameraPreset('walk_in')}
            title="واجهة المحل الرئيسية"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0E6431] text-white shadow-sm transition hover:bg-[#0B4F27]"
          >
            <Home className="h-5 w-5" />
          </button>
          <div className="min-w-0 text-right">
            <h2 className="truncate text-sm font-black text-[#123D2B] sm:text-base">
              {decor.emoji} {store.name}
            </h2>
            <p className="truncate text-[11px] font-semibold text-[#5E7068]">
              {BUSINESS_TYPE_LABELS[store.business_type]} •{' '}
              {store.region?.name_ar ?? 'جزيرة سقطرى'}
            </p>
          </div>
        </div>

        {/* Center: Socotra Market Brand Mark (Visible on tablet/desktop matching mockup!) */}
        <div className="hidden items-center gap-2 lg:flex">
          <img
            src="/socotra-logo.jpg"
            alt="سوق سقطرى"
            className="h-10 w-10 rounded-xl object-cover shadow-xs"
          />
          <div className="text-right">
            <p className="text-base font-black leading-none text-[#0E5C2C]">
              سوق سقطرى
            </p>
            <p className="mt-0.5 text-[10px] font-bold text-[#5E7068]">
              كل ما تحتاجه.. في مكان واحد
            </p>
          </div>
        </div>

        {/* Left: Chat with Seller Green Pill + Help Pill + Search Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openShopkeeperChat(null)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0E6431] px-4 py-2 text-xs font-black text-white shadow-sm transition hover:bg-[#0A4E26]"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#FFE066]" />
            <span>تحدث مع البائع</span>
          </button>

          {onOpenHelp && (
            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE6DF] bg-[#FAFDFB] px-3.5 py-2 text-xs font-extrabold text-[#163628] transition hover:border-[#0E6431]/40 hover:bg-[#EEF9F1]"
            >
              <Headphones className="h-3.5 w-3.5 text-[#0E6431]" />
              <span className="hidden sm:inline">مساعدة</span>
            </button>
          )}

          {displayProducts.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              title="بحث عن بضاعة داخل المحل"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                searchOpen
                  ? 'border-[#0E6431] bg-[#0E6431] text-white'
                  : 'border-[#DCE6DF] bg-[#FAFDFB] text-[#163628] hover:border-[#0E6431]/40'
              }`}
            >
              <Search className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* ROW 2: WHITE SHELF & SECTION PILLS + EMERALD "عودة إلى المتاجر" PILL (Exact Mockup!) */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E8F0EA] bg-[#F7F9F7] px-4 py-2.5 sm:px-6">
        <div className="no-scrollbar flex flex-1 flex-nowrap items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => applyCameraPreset('walk_in')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-extrabold shadow-2xs transition ${
              !focusedShelf && activePreset === 'walk_in'
                ? 'border-[#0E6431] bg-[#EEF9F1] text-[#0E5C2C]'
                : 'border-[#E2EAE4] bg-white text-[#1E332A] hover:border-[#0E6431]/40'
            }`}
          >
            <span>جميع المنتجات</span>
            <span className="font-latin text-[11px] font-black text-[#0E6431]">
              ({displayProducts.length})
            </span>
          </button>

          {(Object.keys(SHELF_ZONE_META) as ShelfSlotType[]).map((slotKey) => {
            const meta = SHELF_ZONE_META[slotKey];
            const count = productsByShelf[slotKey].length;
            const active = focusedShelf === slotKey;
            return (
              <button
                key={slotKey}
                type="button"
                onClick={() => walkToShelf(slotKey)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold shadow-2xs transition ${
                  active
                    ? 'border-[#0E6431] bg-[#0E6431] text-white'
                    : 'border-[#E2EAE4] bg-white text-[#1E332A] hover:border-[#0E6431]/45'
                }`}
              >
                <span>{meta.icon}</span>
                <span>{meta.shortLabel}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-latin text-[10px] font-black ${
                      active
                        ? 'bg-white/20 text-[#FFE066]'
                        : 'bg-[#E8F7EC] text-[#0E6431]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            if (onBackToStores) onBackToStores();
            else if (window.history.length > 1) navigate(-1);
            else navigate('/stores');
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0E6431] px-4 py-1.5 text-xs font-black text-white shadow-xs transition hover:bg-[#0A4E26]"
        >
          <span>عودة إلى المتاجر</span>
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Collapsible Instant In-Store Product Search Bar */}
      {searchOpen && displayProducts.length > 0 && (
        <div className="border-b border-[#E6EFE8] bg-white px-4 py-2.5 sm:px-6">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute right-3.5 h-4 w-4 text-[#5E7068]" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`ابحث عن بضاعة داخل ${store.name} للذهاب إلى رفّها فوراً...`}
              className="w-full rounded-full border border-[#CBE2D1] bg-[#F7FBF8] py-2 pr-10 pl-9 text-xs font-semibold text-[#14261E] focus:border-[#0E6431] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3 text-[#61756B] hover:text-[#0E5C2C]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {searchQuery.trim() && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {searchMatches.length === 0 ? (
                <p className="text-[11px] font-semibold text-[#6B7E74]">
                  لا توجد بضاعة مطابقة لـ "{searchQuery}" داخل المحل حالياً.
                </p>
              ) : (
                searchMatches.map((prod) => {
                  const thumb =
                    prod.images?.find((i) => i.is_cover)?.image_url ||
                    prod.images?.[0]?.image_url ||
                    '/sections/socotra-banner.jpg';
                  const slotInfo =
                    SHELF_ZONE_META[prod.shelf_slot || 'left_lower'];
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSearchOpen(false);
                        walkToProduct(prod);
                      }}
                      className="inline-flex items-center gap-2 rounded-2xl border border-[#CBE6D2] bg-[#F4FBF6] px-2.5 py-1.5 text-right text-[11px] transition hover:border-[#0E6431] hover:bg-[#E7F8EC]"
                    >
                      <img
                        src={thumb}
                        alt={prod.title}
                        className="h-7 w-7 rounded-lg object-cover"
                      />
                      <div>
                        <p className="font-black text-[#0D5229]">{prod.title}</p>
                        <p className="text-[10px] font-bold text-[#5B7065]">
                          {slotInfo.icon} {slotInfo.shortLabel} •{' '}
                          <span className="font-latin text-[#14813B]">
                            {formatPrice(prod.price, prod.currency)}
                          </span>
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* LIVE FULL-BLEED 3D ARCHITECTURAL SHOWROOM CANVAS */}
      <div
        className={
          isExpanded
            ? 'relative flex-1 w-full bg-[#EAE4D8]'
            : 'relative h-[470px] w-full bg-[#EAE4D8] sm:h-[570px] lg:h-[630px]'
        }
      >
        {webglError ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <StoreIcon className="mb-3 h-10 w-10 text-[#0D622F]" />
            <p className="text-sm font-black text-[#0D5229]">
              جهازك لا يدعم عرض WebGL ثلاثي الأبعاد حالياً
            </p>
            <p className="mt-1 text-xs text-[#5E7068]">
              يمكنك اختيار أي رف من الشريط بالأعلى لعرض بضائع المحل أو التحدث مع البائع.
            </p>
          </div>
        ) : (
          <div
            ref={mountRef}
            className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
          />
        )}

        {/* RIGHT FLOATING ZOOM IN / ZOOM OUT / FULLSCREEN DARK CIRCLE STACK (Exact Mockup!) */}
        {!webglError && (
          <div className="absolute left-3.5 bottom-24 z-10 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => handleZoom(0.78)}
              title="تقريب"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#121D17]/75 text-white shadow-lg backdrop-blur-md transition hover:bg-[#0E6431]"
            >
              <ZoomIn className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(1.25)}
              title="تبعيد"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#121D17]/75 text-white shadow-lg backdrop-blur-md transition hover:bg-[#0E6431]"
            >
              <ZoomOut className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              title={isExpanded ? 'تصغير' : 'ملء الشاشة'}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#121D17]/75 text-white shadow-lg backdrop-blur-md transition hover:bg-[#0E6431]"
            >
              {isExpanded ? (
                <Minimize2 className="h-4.5 w-4.5" />
              ) : (
                <Maximize2 className="h-4.5 w-4.5" />
              )}
            </button>
          </div>
        )}

        {/* BOTTOM-RIGHT FLOATING "عرض ثلاثي الأبعاد 360°" WHITE PILL (Exact Mockup!) */}
        {!focusedShelf && !selectedProduct && !chatOpenInsideShop && !webglError && (
          <>
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className={`absolute right-4 bottom-4 z-10 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-black shadow-[0_10px_28px_rgba(0,0,0,0.18)] backdrop-blur-md transition sm:px-5 sm:text-sm ${
                autoRotate
                  ? 'border-[#35A645] bg-[#E8F9EC]/95 text-[#0B5528]'
                  : 'border-white/80 bg-white/95 text-[#142B20] hover:bg-white'
              }`}
            >
              <RotateCw
                className={`h-4 w-4 text-[#0E6431] ${autoRotate ? 'animate-spin' : ''}`}
              />
              <span>عرض ثلاثي الأبعاد 360°</span>
              <Box className="h-4 w-4 text-[#0E6431]" />
            </button>

            {/* BOTTOM-LEFT FLOATING EMERALD "إضافة إلى السلة" CAPSULE (Exact Mockup!) */}
            <button
              type="button"
              onClick={handlePrimaryCartButton}
              className="absolute left-4 bottom-4 z-10 inline-flex items-center gap-2.5 rounded-full bg-gradient-to-l from-[#0B5D28] via-[#0F6F33] to-[#1A8A41] px-4 py-2.5 text-xs font-black text-white shadow-[0_12px_30px_rgba(11,93,40,0.4)] transition hover:brightness-105 sm:px-6 sm:text-sm"
            >
              <span>
                {cartCount > 0 ? `السلة (${cartCount})` : 'إضافة إلى السلة'}
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#0E6431]">
                <ShoppingCart className="h-4 w-4" />
              </span>
            </button>
          </>
        )}

        {/* SHELF INSPECTOR OVERLAY (When customer walks to ANY shelf!) */}
        {focusedShelf && !selectedProduct && !chatOpenInsideShop && (
          <div
            dir="rtl"
            className="absolute inset-x-3 bottom-3 z-20 mx-auto max-w-2xl overflow-hidden rounded-[22px] border-2 border-[#0E6431] bg-white/97 shadow-[0_20px_50px_rgba(7,43,21,0.34)] backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-2 bg-gradient-to-l from-[#0B5D28] via-[#137A37] to-[#239C45] px-3.5 py-2.5 text-white">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#FFE066]" />
                <p className="text-xs font-black">
                  {SHELF_ZONE_META[focusedShelf].icon}{' '}
                  {SHELF_ZONE_META[focusedShelf].label} (
                  {focusedShelfProducts.length} منتج)
                </p>
              </div>
              <button
                type="button"
                onClick={() => applyCameraPreset('walk_in')}
                className="inline-flex items-center gap-1 rounded-full bg-white/18 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-white/28"
              >
                <ArrowRight className="h-3 w-3" />
                العودة للمحل
              </button>
            </div>

            {focusedShelfProducts.length === 0 ? (
              <div className="p-4 text-center">
                <p className="text-xs font-extrabold text-[#123D32]">
                  لا توجد بضائع موضوعة في {SHELF_ZONE_META[focusedShelf].label} حالياً
                </p>
                <p className="mt-1 text-[11px] text-[#5E7068]">
                  اضغط على رف آخر من داخل المحل أو من الشريط بالأعلى لتصفح باقي البضائع.
                </p>
              </div>
            ) : (
              <div className="no-scrollbar flex gap-2.5 overflow-x-auto p-3">
                {focusedShelfProducts.map((prod) => {
                  const thumb =
                    prod.images?.find((i) => i.is_cover)?.image_url ||
                    prod.images?.[0]?.image_url ||
                    '/sections/socotra-banner.jpg';
                  return (
                    <div
                      key={prod.id}
                      className="flex w-52 shrink-0 flex-col overflow-hidden rounded-2xl border border-[#DCECE0] bg-[#FAFDFB] shadow-xs"
                    >
                      <button
                        type="button"
                        onClick={() => walkToProduct(prod)}
                        className="flex items-center gap-2.5 p-2 text-right hover:bg-[#EFF9F1]"
                      >
                        <img
                          src={thumb}
                          alt={prod.title}
                          className="h-14 w-14 shrink-0 rounded-xl object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-[11px] font-black text-[#0D5229]">
                            {prod.title}
                          </p>
                          <p className="mt-0.5 font-latin text-xs font-black text-[#14813B]">
                            {formatPrice(prod.price, prod.currency)}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 border-t border-[#E6F2E9] bg-white p-1.5">
                        {prod.quantity <= 0 ||
                        prod.availability_status === 'out_of_stock' ? (
                          <span className="inline-flex flex-1 items-center justify-center rounded-full bg-red-50 py-1 text-[10px] font-black text-red-700">
                            نفد / محجوز
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onAddToCart(prod)}
                            className="socotra-pill-green inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1 text-[10px] font-black text-white"
                          >
                            <ShoppingCart className="h-3 w-3" />
                            للسلة ({prod.quantity})
                          </button>
                        )}
                        {onInspectProduct && (
                          <button
                            type="button"
                            onClick={() => onInspectProduct(prod)}
                            className="inline-flex items-center justify-center rounded-full border border-[#D4E9DA] bg-[#F4FAF5] px-2.5 py-1 text-[10px] font-bold text-[#0D5229]"
                          >
                            التفاصيل
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openShopkeeperChat(prod)}
                          title="اسأل البائع"
                          className="inline-flex items-center justify-center rounded-full border border-[#D4E9DA] bg-white p-1 text-[#0D622F]"
                        >
                          <MessageSquare className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SELECTED SPECIFIC 3D PRODUCT QUICK-BUY HUD CARD */}
        {selectedProduct && !chatOpenInsideShop && (
          <div className="absolute inset-x-3 bottom-3 z-20 mx-auto flex max-w-md items-center gap-3 rounded-2xl border-2 border-[#0E6431] bg-white/98 p-3 shadow-2xl backdrop-blur-md">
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
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-black text-[#0D5229]">
                  {selectedProduct.title}
                </p>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-black ${
                    selectedProduct.model_3d_url
                      ? 'bg-[#E5FAD2] text-[#0D5B2B]'
                      : 'bg-[#F3F5F4] text-[#5B7065]'
                  }`}
                >
                  {selectedProduct.model_3d_url ? '🧊 3D GLB' : '🖼️ صور'}
                </span>
              </div>
              <p className="mt-0.5 font-latin text-sm font-black text-[#14813B]">
                {formatPrice(selectedProduct.price, selectedProduct.currency)}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {selectedProduct.quantity <= 0 ||
                selectedProduct.availability_status === 'out_of_stock' ? (
                  <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-[11px] font-black text-red-700">
                    نفد المخزون / محجوز
                  </span>
                ) : (
                  <>
                    {onBuyNow && (
                      <button
                        type="button"
                        onClick={() => onBuyNow(selectedProduct)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#E9A83A] px-3 py-1 text-[11px] font-black text-[#123D32] shadow-xs hover:brightness-105"
                      >
                        <Zap className="h-3 w-3" />
                        شراء الآن
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAddToCart(selectedProduct)}
                      className="socotra-pill-green inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black text-white"
                    >
                      <ShoppingCart className="h-3 w-3" />
                      للسلة ({selectedProduct.quantity})
                    </button>
                  </>
                )}
                {onInspectProduct && (
                  <button
                    type="button"
                    onClick={() => onInspectProduct(selectedProduct)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#35A645] bg-[#EEFAEF] px-2.5 py-1 text-[11px] font-extrabold text-[#0D5229]"
                  >
                    <Eye className="h-3 w-3" />
                    معاينة 360°
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openShopkeeperChat(selectedProduct)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D4E9DA] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0D5229]"
                >
                  <MessageSquare className="h-3 w-3" />
                  البائع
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
    </section>
  );
};
