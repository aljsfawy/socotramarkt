import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ArrowRight,
  Box,
  Camera,
  Eye,
  Layers,
  Maximize2,
  MessageSquare,
  Minimize2,
  Move3d,
  Phone,
  RotateCw,
  Search,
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

const SHELF_ZONE_META: Record<
  ShelfSlotType,
  { label: string; icon: string; shortLabel: string }
> = {
  window_display: {
    label: 'فاترينة الواجهة الزجاجية',
    shortLabel: 'فاترينة الواجهة',
    icon: '🪟',
  },
  center_island: {
    label: 'طاولة العرض الوسطى VIP',
    shortLabel: 'طاولة الوسط',
    icon: '👑',
  },
  right_lower: {
    label: 'الرف الأيمن السفلي',
    shortLabel: 'الأيمن السفلي',
    icon: '➡️',
  },
  right_upper: {
    label: 'الأرفف اليمنى العلوية',
    shortLabel: 'الأيمن العلوي',
    icon: '↗️',
  },
  left_lower: {
    label: 'الرف الأيسر السفلي',
    shortLabel: 'الأيسر السفلي',
    icon: '⬅️',
  },
  left_upper: {
    label: 'الأرفف اليسرى العلوية',
    shortLabel: 'الأيسر العلوي',
    icon: '↖️',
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

function createFloorTexture(
  decor: DecorThemeSpec,
  repeatScale: number
): THREE.CanvasTexture {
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
  c.height = 190;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 640, 190);

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRectPath(ctx, 14, 14, 612, 134, 42);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 7;
  ctx.stroke();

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

/**
 * Full-bleed crisp real product photo texture (looks like real physical merchandise / packaging / apparel,
 * NOT a flat UI card!) — price sits separately on a realistic physical shelf-edge price tag!
 */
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

    // Subtle luxury vignette at bottom edge for crisp title imprint
    const grad = ctx.createLinearGradient(0, 355, 0, 460);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(6,28,15,0.82)');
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

    ctx.strokeStyle = decor.accentColor;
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

/** Realistic small physical price tag clipped to the front edge of each shelf! */
function createShelfPriceTagTexture(
  priceText: string,
  title: string,
  decor: DecorThemeSpec
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 104;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 320, 104);
  ctx.fillStyle = decor.awningPrimary;
  ctx.fillRect(0, 0, 320, 34);
  ctx.strokeStyle = decor.accentColor;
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

/** Clean clickable aisle/shelf zone header placard ("اضغط لعرض هذا الرف") */
function createShelfHeaderSignTexture(
  label: string,
  count: number,
  decor: DecorThemeSpec
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 110;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = decor.awningPrimary;
  drawRoundedRectPath(ctx, 6, 6, 500, 98, 22);
  ctx.fill();
  ctx.strokeStyle = decor.accentColor;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 30px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText(`${label} (${count})`, 256, 44);

  ctx.fillStyle = '#FFE066';
  ctx.font = '700 20px Tajawal, "Segoe UI", sans-serif';
  ctx.fillText('اضغط هنا للذهاب إلى هذا الرف وتفحص بضائعه', 256, 82);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * GENUINE REALISTIC 3D STORE SHOWROOM:
 * - Real products stand FLUSH on shelves with depth-stacked twins & physical shelf-edge price tags
 * - Real 3D hanging garments with hooks touching the gold rail + sculpted boutique mannequins
 * - Clicking ANY 3D shelf or zone sign smoothly WALKS the customer straight up to that shelf
 *   and opens the live Shelf Inspector panel showing all items on that exact shelf!
 * - Clicking the 3D shopkeeper avatar opens live real-time In-Store Chat!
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
  const [focusedShelf, setFocusedShelf] = useState<ShelfSlotType | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [chatOpenInsideShop, setChatOpenInsideShop] = useState(false);
  const [chatContextProduct, setChatContextProduct] = useState<StoreProduct | null>(null);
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
  const isGroceryDecor = decor.id === 'grocery_market';
  const isOfficeDecor = decor.id === 'real_estate_office';

  const displayProducts = useMemo(
    () => products.slice(0, Math.min(totalShelfCapacity, sizeSpec.maxProducts)),
    [products, totalShelfCapacity, sizeSpec.maxProducts]
  );

  // Keep selectedProduct synced if real-time stock changes while open!
  useEffect(() => {
    if (!selectedProduct) return;
    const latest = products.find((p) => p.id === selectedProduct.id);
    if (latest && (latest.quantity !== selectedProduct.quantity || latest.availability_status !== selectedProduct.availability_status)) {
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

  // Deterministic slot assignment shared between 3D engine & Shelf Inspector UI!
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
      'right_lower',
      'left_lower',
      'center_island',
      'window_display',
      'right_upper',
      'left_upper',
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
      walk_in: {
        label: 'دخول المحل',
        pos: [0, 1.76, dh + 1.5],
        target: [0, 1.55, -dh * 0.6],
      },
      overview: {
        label: 'جولة 3D شاملة',
        pos: [hw * 0.5, sizeSpec.ceilingH * 0.72, dh + 2.0],
        target: [0, 1.5, -0.5],
      },
      window: {
        label: 'فاترينة الواجهة',
        pos: [0, 2.05, dh + 3.8],
        target: [0, 1.45, dh - 0.7],
      },
      right_shelf: {
        label: 'الأرفف اليمنى',
        pos: [hw - 3.6, 1.85, -0.2],
        target: [hw - 0.45, 1.65, -0.35],
      },
      left_shelf: {
        label: 'الأرفف اليسرى',
        pos: [-hw + 3.6, 1.85, -0.2],
        target: [-hw + 0.45, 1.65, -0.35],
      },
      owner_chat: {
        label: 'البائع والكاشير',
        pos: [0.35, 1.86, -dh + 3.9],
        target: [-0.25, 1.68, -dh + 1.0],
      },
    };
  }, [sizeSpec]);

  // Exact close-up first-person walk-to-shelf camera coordinates!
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
        pos: [0, 1.72, dh + 2.95],
        target: [0, 1.15, dh - 0.75],
      },
      center_island: {
        pos: [0, 2.05, dh * 0.16 + 2.95],
        target: [0, 1.28, dh * 0.16],
      },
      right_lower: {
        pos: [hw - 3.1, 1.52, -0.35],
        target: [hw - 0.45, 1.38, -0.35],
      },
      right_upper: {
        pos: [hw - 3.35, Math.min(ch - 1.0, 2.75), -0.35],
        target: [hw - 0.45, Math.min(ch - 1.1, 2.65), -0.35],
      },
      left_lower: {
        pos: [-hw + 3.1, 1.52, -0.35],
        target: [-hw + 0.45, 1.38, -0.35],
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

  const productWorldPosRef = useRef<Map<string, { pos: THREE.Vector3; normal: THREE.Vector3 }>>(
    new Map()
  );

  const applyCameraPreset = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    setFocusedShelf(null);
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

    productWorldPosRef.current.clear();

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

      const hw = sizeSpec.halfW;
      const dh = sizeSpec.depthHalf;
      const ch = sizeSpec.ceilingH;
      const roomW = hw * 2;
      const roomD = dh * 2;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(decor.skyColor);
      scene.fog = new THREE.Fog(decor.skyColor, roomD * 1.9, roomD * 4.2);

      const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 95);
      camera.position.set(...cameraPresets.walk_in.pos);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...cameraPresets.walk_in.target);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.minPolarAngle = 0.2;
      controls.minDistance = 1.3;
      controls.maxDistance = Math.max(13, roomD * 1.6);
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.34;

      const stopLerp = () => {
        targetPresetRef.current.lerping = false;
      };
      controls.addEventListener('start', stopLerp);

      // 1. Lighting
      scene.add(
        new THREE.HemisphereLight(0xffffff, 0xcbe3d2, isTechDecor ? 0.98 : 1.18)
      );
      const sunLight = new THREE.DirectionalLight(0xfff8e8, 1.05);
      sunLight.position.set(hw * 0.8, ch * 2.2, dh * 1.6);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      scene.add(sunLight);

      const pointColor = isTechDecor ? 0xd8f3ff : 0xffefc6;
      const lightZPositions =
        config.shop_size === 'mega'
          ? [-dh * 0.6, 0, dh * 0.55]
          : [-dh * 0.45, dh * 0.35];
      lightZPositions.forEach((lz) => {
        [-hw * 0.55, hw * 0.55].forEach((lx) => {
          const pt = new THREE.PointLight(pointColor, 11.5, roomW * 1.35);
          pt.position.set(lx, ch - 0.55, lz);
          scene.add(pt);
        });
      });

      // 2. Materials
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
        roughness: isTechDecor ? 0.22 : 0.46,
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
        opacity: 0.22,
        roughness: 0.08,
        metalness: 0.1,
      });
      const ledStripMat = new THREE.MeshBasicMaterial({ color: decor.ledColor });
      const whiteMarbleMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.16,
        metalness: 0.08,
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

      // 3. Floor & Entrance Carpet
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

      // 4. Walls, Ceiling & Lighting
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
        [-hw * 0.45, hw * 0.45].forEach((px) => {
          [-dh * 0.3, dh * 0.3].forEach((pz) => {
            const col = new THREE.Mesh(
              new THREE.CylinderGeometry(0.24, 0.28, ch, 18),
              whiteMarbleMat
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

      // 5. Glass Shopfront Entrance & Clickable Window Display Pedestals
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
        registerShelfClickable(sill, 'window_display');

        const sillTop = new THREE.Mesh(
          new THREE.BoxGeometry(winWidth + 0.16, 0.08, 1.5),
          whiteMarbleMat
        );
        sillTop.position.set(wx, 0.49, dh - 0.6);
        scene.add(sillTop);
        registerShelfClickable(sillTop, 'window_display');
      });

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

      // 6. Dual Illuminated Signboards with Real Store Logo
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

      // 7. Cashier Counter Desk + Interactive 3D Shopkeeper Avatar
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
        whiteMarbleMat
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

      let ownerAvatarGroup: THREE.Group | null = null;
      let speechBubbleMesh: THREE.Mesh | null = null;

      if (config.show_owner_avatar) {
        ownerAvatarGroup = new THREE.Group();
        ownerAvatarGroup.position.set(-0.28, 0, counterZ - 0.72);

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

        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.2, 0.24, 16),
          new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 })
        );
        collar.position.set(0, 1.46, 0.16);
        ownerAvatarGroup.add(collar);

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

        const bubbleTex = createSpeechBubbleTexture(ownerDisplayName, decor.accentColor);
        const bubbleMat = new THREE.MeshBasicMaterial({
          map: bubbleTex,
          transparent: true,
        });
        speechBubbleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.58), bubbleMat);
        speechBubbleMesh.position.set(0, 2.66, 0.12);
        ownerAvatarGroup.add(speechBubbleMesh);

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

      // 8. Clickable Center Island Showcase Pedestal
      const islandRadius = config.shop_size === 'mega' ? 1.65 : 1.25;
      const islandZ = dh * 0.16;
      const islandBase = new THREE.Mesh(
        new THREE.CylinderGeometry(islandRadius, islandRadius + 0.1, 0.82, 28),
        wainscotMat
      );
      islandBase.position.set(0, 0.41, islandZ);
      islandBase.castShadow = true;
      islandBase.receiveShadow = true;
      scene.add(islandBase);
      registerShelfClickable(islandBase, 'center_island');

      const islandTop = new THREE.Mesh(
        new THREE.CylinderGeometry(islandRadius + 0.14, islandRadius + 0.11, 0.1, 28),
        whiteMarbleMat
      );
      islandTop.position.set(0, 0.87, islandZ);
      scene.add(islandTop);
      registerShelfClickable(islandTop, 'center_island');

      const islandRing = new THREE.Mesh(
        new THREE.TorusGeometry(islandRadius + 0.1, 0.038, 12, 40),
        accentMat
      );
      islandRing.rotation.x = Math.PI / 2;
      islandRing.position.set(0, 0.83, islandZ);
      scene.add(islandRing);

      // 9. CLICKABLE MULTI-TIER WALL SHELVES + ZONE PLACARD SIGNS!
      const wallShelfLength = roomD - 2.9;
      const shelfCenterZ = -0.35;
      const tierCount = config.shelf_tiers;
      const minTierY = isClothingDecor ? 1.98 : 0.96;
      const maxTierY = Math.min(ch - 1.18, isClothingDecor ? ch - 1.15 : ch - 1.1);
      const tierHeights: number[] = [];

      if (isClothingDecor) {
        tierHeights.push(2.08);
        for (let t = 1; t < tierCount; t++) {
          const frac = t / Math.max(1, tierCount - 1);
          tierHeights.push(2.46 + frac * Math.max(0.75, maxTierY - 2.46));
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
              accentMat
            );
            rail.rotation.x = Math.PI / 2;
            rail.position.set(sx, ty, shelfCenterZ);
            scene.add(rail);
            registerShelfClickable(rail, slotKey);

            const plinth = new THREE.Mesh(
              new THREE.BoxGeometry(0.96, 0.22, wallShelfLength + 0.1),
              wainscotMat
            );
            plinth.position.set(sx, 0.11, shelfCenterZ);
            scene.add(plinth);
            registerShelfClickable(plinth, slotKey);
          } else {
            const plank = new THREE.Mesh(
              new THREE.BoxGeometry(0.96, 0.09, wallShelfLength + 0.16),
              shelfMat
            );
            plank.position.set(sx, ty, shelfCenterZ);
            plank.castShadow = true;
            plank.receiveShadow = true;
            scene.add(plank);
            registerShelfClickable(plank, slotKey);

            const led = new THREE.Mesh(
              new THREE.BoxGeometry(0.06, 0.03, wallShelfLength),
              ledStripMat
            );
            led.position.set(sx + (isRight ? -0.4 : 0.4), ty - 0.06, shelfCenterZ);
            scene.add(led);
          }
        });

        // Clickable Glowing Shelf Zone Header Placard right above each side wall!
        const lowerSlot: ShelfSlotType = isRight ? 'right_lower' : 'left_lower';
        const upperSlot: ShelfSlotType = isRight ? 'right_upper' : 'left_upper';
        const totalOnSide =
          productsByShelf[lowerSlot].length + productsByShelf[upperSlot].length;
        const headerTex = createShelfHeaderSignTexture(
          isRight ? 'قسم الأرفف اليمنى' : 'قسم الأرفف اليسرى',
          totalOnSide,
          decor
        );
        const headerSign = new THREE.Mesh(
          new THREE.PlaneGeometry(2.35, 0.52),
          new THREE.MeshBasicMaterial({ map: headerTex, transparent: true })
        );
        headerSign.position.set(
          sx + (isRight ? -0.18 : 0.18),
          ch - 0.62,
          shelfCenterZ
        );
        headerSign.rotation.y = isRight ? -Math.PI / 2 : Math.PI / 2;
        scene.add(headerSign);
        registerShelfClickable(headerSign, lowerSlot);
      });

      // Decor Props
      if (isClothingDecor) {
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

      const addPlant = (px: number, pz: number) => {
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.3, 0.21, 0.52, 16),
          new THREE.MeshStandardMaterial({ color: '#C97B4B', roughness: 0.7 })
        );
        pot.position.set(px, 0.26, pz);
        pot.castShadow = true;
        scene.add(pot);

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.08, 0.82, 10),
          new THREE.MeshStandardMaterial({ color: '#8A5D36', roughness: 0.6 })
        );
        trunk.position.set(px, 0.82, pz);
        scene.add(trunk);

        const crown = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 16, 12),
          new THREE.MeshStandardMaterial({ color: '#1F963B', roughness: 0.75 })
        );
        crown.scale.set(1.2, 0.65, 1.2);
        crown.position.set(px, 1.34, pz);
        crown.castShadow = true;
        scene.add(crown);
      };
      addPlant(-hw + 0.75, dh - 0.9);
      addPlant(hw - 0.75, dh - 0.9);
      if (!isClothingDecor) addPlant(-hw + 1.15, -dh + 0.75);
      if (!isOfficeDecor) addPlant(hw - 1.15, -dh + 0.75);

      // 10. FLUSH-MOUNTED REALISTIC SLOT COORDINATES ENGINE
      const bays = config.shelves_per_wall;
      const bayZs: number[] = [];
      for (let i = 0; i < bays; i++) {
        const usableLen = wallShelfLength - 0.95;
        const frac = i / (bays - 1);
        bayZs.push(shelfCenterZ + usableLen / 2 - frac * usableLen);
      }

      // Each coordinate represents the EXACT resting surface (or rail Y for hanging garments!)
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
            surfacePos: [-winCenterX, 0.53, dh - 0.62],
            rotY: 0,
            normal: [0, 0, 1],
            tierIdx: 0,
            isHangingRail: false,
          },
          {
            surfacePos: [winCenterX, 0.53, dh - 0.62],
            rotY: 0,
            normal: [0, 0, 1],
            tierIdx: 0,
            isHangingRail: false,
          },
        ],
        center_island: [
          {
            surfacePos: [-0.56, 0.92, islandZ - 0.14],
            rotY: 0.3,
            normal: [-0.28, 0, 0.96],
            tierIdx: 0,
            isHangingRail: false,
          },
          {
            surfacePos: [0.56, 0.92, islandZ - 0.14],
            rotY: -0.3,
            normal: [0.28, 0, 0.96],
            tierIdx: 0,
            isHangingRail: false,
          },
          {
            surfacePos: [0, 0.92, islandZ + 0.48],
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
        const surfaceY = isRail ? ty : ty + 0.045;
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
      const cardScale = bays >= 5 ? 0.84 : 0.94;

      // 11. RENDER EVERY REAL STORE PRODUCT FLUSH ON ITS ASSIGNED SHELF WITH REALISTIC PACKAGING & PRICE TAGS!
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

        // If clothing_hanger was selected on a regular shelf (not rail), fall back cleanly to mannequin_stand
        if (effectiveStyle === 'clothing_hanger' && !coord.isHangingRail) {
          effectiveStyle = 'mannequin_stand';
        }

        const group = new THREE.Group();
        group.position.set(...coord.surfacePos);
        group.rotation.y = coord.rotY;
        group.scale.setScalar(cardScale);

        const initialPhotoTex = createRealProductPhotoTexture(product.title, decor);
        const photoFrontMat = new THREE.MeshStandardMaterial({
          map: initialPhotoTex,
          roughness: 0.3,
          metalness: 0.04,
        });
        const boxSideMat = new THREE.MeshStandardMaterial({
          color: decor.awningPrimary,
          roughness: 0.42,
          metalness: 0.12,
        });
        const boxTopMat = new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          roughness: 0.35,
        });

        let hitTarget: THREE.Mesh;

        if (effectiveStyle === 'clothing_hanger') {
          // HOOK SITS FLUSH ON THE GOLD RAIL (local y = 0)!
          const hook = new THREE.Mesh(
            new THREE.TorusGeometry(0.055, 0.015, 8, 16, Math.PI),
            accentMat
          );
          hook.position.set(0, -0.02, 0);
          group.add(hook);

          const hangerLeft = new THREE.Mesh(
            new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8),
            shelfMat
          );
          hangerLeft.position.set(-0.18, -0.13, 0);
          hangerLeft.rotation.z = 1.24;
          group.add(hangerLeft);

          const hangerRight = new THREE.Mesh(
            new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8),
            shelfMat
          );
          hangerRight.position.set(0.18, -0.13, 0);
          hangerRight.rotation.z = -1.24;
          group.add(hangerRight);

          // Garment drape hanging smoothly from hanger shoulders down to local y = -1.08
          const garment = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.9, 0.12), [
            boxSideMat,
            boxSideMat,
            shelfMat,
            boxSideMat,
            photoFrontMat,
            photoFrontMat,
          ]);
          garment.position.set(0, -0.64, 0);
          garment.castShadow = true;
          group.add(garment);

          // Small price tag pinned neatly on bottom corner
          const tagTex = createShelfPriceTagTexture(priceText, product.title, decor);
          const priceTag = new THREE.Mesh(
            new THREE.PlaneGeometry(0.46, 0.15),
            new THREE.MeshBasicMaterial({ map: tagTex })
          );
          priceTag.position.set(0, -1.18, 0.08);
          group.add(priceTag);

          hitTarget = garment;
          swayingGarments.push(group);
        } else if (effectiveStyle === 'mannequin_stand') {
          // WEIGHTED GOLD BASE SITS FLUSH ON SURFACE (local y = 0)!
          const base = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.28, 0.06, 18),
            accentMat
          );
          base.position.set(0, 0.03, 0);
          group.add(base);

          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.03, 0.34, 12),
            accentMat
          );
          pole.position.set(0, 0.22, 0);
          group.add(pole);

          const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.84, 0.18), [
            accentMat,
            accentMat,
            accentMat,
            accentMat,
            photoFrontMat,
            boxSideMat,
          ]);
          torso.position.set(0, 0.78, 0);
          torso.castShadow = true;
          group.add(torso);

          const neck = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.1, 0.12, 14),
            accentMat
          );
          neck.position.set(0, 1.26, 0);
          group.add(neck);

          // Front counter price plaque
          const tagTex = createShelfPriceTagTexture(priceText, product.title, decor);
          const pricePlaque = new THREE.Mesh(
            new THREE.PlaneGeometry(0.46, 0.15),
            new THREE.MeshBasicMaterial({ map: tagTex })
          );
          pricePlaque.position.set(0, 0.14, 0.3);
          pricePlaque.rotation.x = -0.35;
          group.add(pricePlaque);

          hitTarget = torso;
        } else if (effectiveStyle === 'glass_case') {
          // LUXURY PLINTH & GLASS VITRINE FLUSH AT LOCAL y = 0!
          const plinth = new THREE.Mesh(
            new THREE.BoxGeometry(0.76, 0.07, 0.46),
            accentMat
          );
          plinth.position.set(0, 0.035, 0);
          group.add(plinth);

          const innerProduct = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.68, 0.24), [
            boxSideMat,
            boxSideMat,
            boxTopMat,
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

          const tagTex = createShelfPriceTagTexture(priceText, product.title, decor);
          const priceTag = new THREE.Mesh(
            new THREE.PlaneGeometry(0.48, 0.15),
            new THREE.MeshBasicMaterial({ map: tagTex })
          );
          priceTag.position.set(0, 0.08, 0.28);
          priceTag.rotation.x = -0.35;
          group.add(priceTag);

          hitTarget = innerProduct;
        } else {
          // REALISTIC PHYSICAL PRODUCT BOX FLUSH ON SHELF + NEAT BACK-ROW STOCK TWIN + SHELF-EDGE PRICE TAG!
          const boxW = 0.56;
          const boxH = 0.64;
          const boxD = 0.26;

          // Front primary unit standing flush on the shelf (bottom at local y = 0)
          const mainBox = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), [
            boxSideMat,
            boxSideMat,
            boxTopMat,
            boxSideMat,
            photoFrontMat,
            boxSideMat,
          ]);
          mainBox.position.set(0, boxH / 2, 0.08);
          mainBox.castShadow = true;
          mainBox.receiveShadow = true;
          group.add(mainBox);

          // Neat stocked back-row twin unit right behind it (gives genuine full-shelf depth!)
          if (product.quantity > 1) {
            const backBox = new THREE.Mesh(
              new THREE.BoxGeometry(boxW * 0.96, boxH * 0.96, boxD),
              [boxSideMat, boxSideMat, boxTopMat, boxSideMat, photoFrontMat, boxSideMat]
            );
            backBox.position.set(0.04, (boxH * 0.96) / 2, -0.2);
            backBox.castShadow = true;
            group.add(backBox);
          }

          // Realistic shelf-edge price tag clipped right onto the front lip of the plank!
          const tagTex = createShelfPriceTagTexture(priceText, product.title, decor);
          const shelfTag = new THREE.Mesh(
            new THREE.PlaneGeometry(0.48, 0.15),
            new THREE.MeshBasicMaterial({ map: tagTex })
          );
          shelfTag.position.set(0, -0.045, 0.44);
          shelfTag.rotation.x = -0.22;
          group.add(shelfTag);

          hitTarget = mainBox;
        }

        scene.add(group);
        clickableProductMeshes.push(hitTarget);
        meshToProduct.set(hitTarget, product);

        // Save world position for smooth walk-to-product focus!
        productWorldPosRef.current.set(product.id, {
          pos: new THREE.Vector3(...coord.surfacePos),
          normal: new THREE.Vector3(...coord.normal),
        });

        // Load real high-res product image asynchronously
        if (imgUrl) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const loadedTex = createRealProductPhotoTexture(product.title, decor, img);
            photoFrontMat.map = loadedTex;
            photoFrontMat.needsUpdate = true;
          };
          img.src = imgUrl;
        }
      });

      // 12. SUBTLE REALISTIC BOUTIQUE DECOR FILLER PROPS ON EMPTY SHELF BAYS
      //     (So every shelf looks tidy & stocked — clicking them still walks to that shelf!)
      const fillerColors = ['#E8EFE9', '#F4EBD9', '#DDE8E0', '#EFE6DC'];
      (['right_lower', 'left_lower', 'right_upper', 'left_upper'] as ShelfSlotType[]).forEach(
        (slotKey) => {
          const coords = slotCoords[slotKey];
          coords.forEach((coord, idx) => {
            if (occupiedKeys.has(`${slotKey}:${idx}`)) return;
            if (coord.isHangingRail) {
              // Neat folded garment stack on the plinth below empty hanging bays
              const foldGroup = new THREE.Group();
              foldGroup.position.set(coord.surfacePos[0], 0.22, coord.surfacePos[2]);
              foldGroup.rotation.y = coord.rotY;
              for (let s = 0; s < 3; s++) {
                const folded = new THREE.Mesh(
                  new THREE.BoxGeometry(0.46, 0.08, 0.34),
                  new THREE.MeshStandardMaterial({
                    color: fillerColors[(idx + s) % fillerColors.length],
                    roughness: 0.78,
                  })
                );
                folded.position.set(0, 0.04 + s * 0.085, 0);
                folded.castShadow = true;
                foldGroup.add(folded);
                registerShelfClickable(folded, slotKey);
              }
              scene.add(foldGroup);
            } else {
              // Minimalist neat luxury packaging cube sitting flush on empty shelf bay
              const propBox = new THREE.Mesh(
                new THREE.BoxGeometry(0.36, 0.28, 0.28),
                new THREE.MeshStandardMaterial({
                  color: fillerColors[idx % fillerColors.length],
                  roughness: 0.65,
                })
              );
              propBox.position.set(
                coord.surfacePos[0],
                coord.surfacePos[1] + 0.14,
                coord.surfacePos[2]
              );
              propBox.rotation.y = coord.rotY;
              propBox.castShadow = true;
              scene.add(propBox);
              registerShelfClickable(propBox, slotKey);
            }
          });
        }
      );

      // 13. 3D RAYCASTING:
      //     Priority 1: Shop Owner Avatar -> In-Store Live Chat
      //     Priority 2: Specific Real Product -> Zoom to Product & Quick-Buy HUD
      //     Priority 3: ANY Shelf / Island / Window / Section Header -> Walk right up to that Shelf & Show Shelf Contents!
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

      // 14. Resize Observer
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

      // 15. Animation Loop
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
          ownerAvatarGroup.position.y = Math.sin(t * 1.8) * 0.03;
          ownerAvatarGroup.rotation.y = Math.sin(t * 0.9) * 0.08;
        }
        if (speechBubbleMesh) {
          speechBubbleMesh.position.y = 2.66 + Math.sin(t * 2.5) * 0.04;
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
    slotAssignments,
    productsByShelf,
    isClothingDecor,
    isTechDecor,
    isGroceryDecor,
    isOfficeDecor,
  ]);

  const focusedShelfProducts = focusedShelf ? productsByShelf[focusedShelf] : [];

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
              اضغط على أي رف داخل المحل لتذهب إليه مباشرة وتشاهد بضائعه المرتبة، أو اضغط على البائع للدردشة!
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

      {/* Quick Walk-to-Shelf & Camera Navigation Bar */}
      <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-[#EBF3ED] bg-[#F7FBF8] px-4 py-2">
        <button
          type="button"
          onClick={() => applyCameraPreset('walk_in')}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
            !focusedShelf && activePreset === 'walk_in'
              ? 'socotra-pill-green text-white'
              : 'border border-[#DCECE0] bg-white text-[#162720] hover:border-[#6BC644]'
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          دخول المحل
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
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                active
                  ? 'socotra-pill-green text-white shadow-sm'
                  : 'border border-[#DCECE0] bg-white text-[#162720] hover:border-[#6BC644]'
              }`}
            >
              <span>{meta.icon}</span>
              <span>{meta.shortLabel}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-latin text-[10px] font-black ${
                  active
                    ? 'bg-white/20 text-[#FFE066]'
                    : count > 0
                    ? 'bg-[#E5FAD2] text-[#0D622F]'
                    : 'bg-[#F1F5F2] text-[#7A8C82]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => applyCameraPreset('overview')}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
            !focusedShelf && activePreset === 'overview'
              ? 'socotra-pill-green text-white'
              : 'border border-[#DCECE0] bg-white text-[#162720] hover:border-[#6BC644]'
          }`}
        >
          جولة 360°
        </button>
      </div>

      {/* In-Store 3D Product Instant Search Bar (Walk directly to any product on its shelf!) */}
      {displayProducts.length > 0 && (
        <div className="relative border-b border-[#EBF3ED] bg-white px-4 py-2">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-[#5E7068]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`ابحث عن بضاعة داخل ${store.name} للذهاب إلى رفّها فوراً...`}
              className="w-full rounded-full border border-[#DCECE0] bg-[#F7FBF8] py-1.5 pr-8 pl-8 text-xs font-semibold text-[#14261E] focus:border-[#14813B] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2.5 text-[#61756B] hover:text-[#0D5229]"
              >
                <X className="h-3.5 w-3.5" />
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
                    SHELF_ZONE_META[prod.shelf_slot || 'right_lower'];
                  const soldOut =
                    prod.quantity <= 0 ||
                    prod.availability_status === 'out_of_stock';
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        walkToProduct(prod);
                      }}
                      className="inline-flex items-center gap-2 rounded-2xl border border-[#CBE6D2] bg-[#F4FBF6] px-2.5 py-1.5 text-right text-[11px] transition hover:border-[#0C5A2B] hover:bg-[#E7F8EC]"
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
                          {soldOut ? ' • نفد' : ` • متاح ${prod.quantity}`}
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

      {/* LIVE 3D WEBGL SHOWROOM CANVAS */}
      <div
        className={
          isExpanded
            ? 'relative flex-1 w-full bg-[#D7EEF9]'
            : 'relative h-[440px] w-full bg-[#D7EEF9] sm:h-[530px]'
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

        {!selectedProduct && !focusedShelf && !chatOpenInsideShop && !webglError && (
          <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#072B15]/78 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-md">
            <Move3d className="h-3.5 w-3.5 text-[#FFE066]" />
            <span>اضغط على أي رف للذهاب إليه • أو على بضاعة للشراء</span>
          </div>
        )}

        {/* SHELF INSPECTOR OVERLAY (Opens automatically when customer walks to ANY shelf!) */}
        {focusedShelf && !selectedProduct && !chatOpenInsideShop && (
          <div
            dir="rtl"
            className="absolute inset-x-2.5 bottom-2.5 z-20 mx-auto max-w-2xl overflow-hidden rounded-[22px] border-2 border-[#35A645] bg-white/97 shadow-[0_20px_50px_rgba(7,43,21,0.34)] backdrop-blur-md"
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

        {/* Selected Specific 3D Product Quick-Buy HUD Card */}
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
                {selectedProduct.quantity <= 0 ||
                selectedProduct.availability_status === 'out_of_stock' ? (
                  <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-[11px] font-black text-red-700">
                    نفد المخزون / محجوز
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAddToCart(selectedProduct)}
                    className="socotra-pill-green inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black text-white"
                  >
                    <ShoppingCart className="h-3 w-3" />
                    أضف للسلة (المتاح: {selectedProduct.quantity})
                  </button>
                )}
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5F1E9] bg-white px-4 py-3 text-xs sm:px-5">
        <span className="font-extrabold text-[#0D5229]">
          🏪 {store.name} •{' '}
          {displayProducts.length > 0
            ? `${displayProducts.length} بضاعة حقيقية مرتبة على ${config.shelf_tiers} طوابق رفوف`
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
