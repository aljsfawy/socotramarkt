import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Box,
  CheckCircle2,
  Image as ImageIcon,
  MessageSquare,
  RotateCw,
  ShoppingCart,
  Store as StoreIcon,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Store, StoreProduct } from '../../types/database';
import { PRODUCT_AVAILABILITY_META } from '../../lib/constants';
import { cn, formatPrice } from '../../lib/utils';
import { Modal } from '../ui/Modal';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface Product360ViewerModalProps {
  product: StoreProduct | null;
  store: Store;
  onClose: () => void;
  onAddToCart: (product: StoreProduct) => void;
  onBuyNow: (product: StoreProduct) => void;
  onAskSeller: (product: StoreProduct) => void;
}

/**
 * Interactive 360° Product Turntable Modal:
 * - If product has a real `.glb` / `.gltf` 3D model: renders a real Three.js WebGL 360° turntable
 *   with mouse/touch rotation, zoom in/out, and auto-spin.
 * - If product only has photos: honestly displays an interactive multi-angle photo viewer with zoom,
 *   clearly labeled as photos without pretending to be a 3D mesh.
 */
export const Product360ViewerModal: React.FC<Product360ViewerModalProps> = ({
  product,
  store,
  onClose,
  onAddToCart,
  onBuyNow,
  onAskSeller,
}) => {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<THREE.PerspectiveCamera | null>(null);
  const ctrlRef = useRef<OrbitControls | null>(null);

  const [autoSpin, setAutoSpin] = useState(true);
  const [loading3D, setLoading3D] = useState(false);
  const [modelError, setModelError] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [photoZoom, setPhotoZoom] = useState(1);

  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;

  const has3DModel = Boolean(product?.model_3d_url && !modelError);
  const photos = product?.images ?? [];

  useEffect(() => {
    setActivePhotoIdx(0);
    setPhotoZoom(1);
    setModelError(false);
    setAutoSpin(true);
  }, [product?.id]);

  // Real GLB/glTF 360° Turntable WebGL Studio
  useEffect(() => {
    if (!product?.model_3d_url || modelError) return;
    const container = canvasHostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let ro: ResizeObserver | null = null;
    let rafId = 0;
    let cancelled = false;

    setLoading3D(true);

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      const w = container.clientWidth || 440;
      const h = container.clientHeight || 340;
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#F5F2EA');

      const camera = new THREE.PerspectiveCamera(42, w / h, 0.05, 40);
      camera.position.set(0, 1.15, 2.75);
      camRef.current = camera;

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 0.55, 0);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.minDistance = 1.1;
      controls.maxDistance = 6.5;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 2.0;
      ctrlRef.current = controls;

      // Studio 3-point lighting
      scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cdb8, 1.35));
      const key = new THREE.DirectionalLight(0xfff8e7, 1.3);
      key.position.set(3, 5, 4);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xe0f7fa, 0.7);
      rim.position.set(-4, 3, -3);
      scene.add(rim);

      // Luxury Socotra Emerald & Gold Turntable Disc
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.02, 0.1, 40),
        new THREE.MeshStandardMaterial({
          color: '#0D5229',
          roughness: 0.35,
          metalness: 0.15,
        })
      );
      disc.position.set(0, -0.05, 0);
      scene.add(disc);

      const goldTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.97, 0.025, 12, 48),
        new THREE.MeshStandardMaterial({
          color: '#E5BD59',
          roughness: 0.22,
          metalness: 0.85,
        })
      );
      goldTrim.rotation.x = Math.PI / 2;
      goldTrim.position.set(0, 0.005, 0);
      scene.add(goldTrim);

      const loader = new GLTFLoader();
      loader.load(
        product.model_3d_url,
        (gltf) => {
          if (cancelled) return;
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const normScale = 1.3 / maxDim;
          model.scale.setScalar(normScale);

          const scaledBox = new THREE.Box3().setFromObject(model);
          const center = scaledBox.getCenter(new THREE.Vector3());
          model.position.x -= center.x;
          model.position.z -= center.z;
          model.position.y -= scaledBox.min.y;
          scene.add(model);
          setLoading3D(false);
        },
        undefined,
        () => {
          if (!cancelled) {
            setLoading3D(false);
            setModelError(true);
          }
        }
      );

      const activeRenderer = renderer;
      const activeControls = controls;

      const handleResize = () => {
        if (!container) return;
        const nw = container.clientWidth || 440;
        const nh = container.clientHeight || 340;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        activeRenderer.setSize(nw, nh);
      };
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(handleResize);
        ro.observe(container);
      }

      const animate = () => {
        rafId = window.requestAnimationFrame(animate);
        activeControls.autoRotate = autoSpinRef.current;
        activeControls.update();
        activeRenderer.render(scene, camera);
      };
      animate();
    } catch {
      setLoading3D(false);
      setModelError(true);
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      controls?.dispose();
      renderer?.dispose();
      camRef.current = null;
      ctrlRef.current = null;
    };
  }, [product?.model_3d_url, modelError]);

  if (!product) return null;

  const isSoldOut =
    product.quantity <= 0 || product.availability_status === 'out_of_stock';
  const availMeta = PRODUCT_AVAILABILITY_META[product.availability_status];

  const handle3DZoom = (factor: number) => {
    const cam = camRef.current;
    const ctrl = ctrlRef.current;
    if (!cam || !ctrl) return;
    const offset = cam.position.clone().sub(ctrl.target);
    const nextDist = THREE.MathUtils.clamp(offset.length() * factor, 1.15, 6.2);
    offset.setLength(nextDist);
    cam.position.copy(ctrl.target.clone().add(offset));
    ctrl.update();
  };

  return (
    <Modal
      isOpen={Boolean(product)}
      onClose={onClose}
      title={product.title}
      subtitle={store.name}
      size="xl"
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" dir="rtl">
        {/* Right/Top Interactive 360° Turntable or Multi-Angle Photo Studio */}
        <div className="space-y-3 lg:col-span-7">
          <div className="relative overflow-hidden rounded-[24px] border border-[#DCE8DF] bg-[#F5F2EA]">
            {/* Honest Mode Badge */}
            <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#072B15]/82 px-3 py-1 text-[11px] font-black text-white backdrop-blur-md">
              {has3DModel ? (
                <>
                  <Box className="h-3.5 w-3.5 text-[#FFE066]" />
                  <span>مجسم ثلاثي الأبعاد حقيقي (GLB / 360°)</span>
                </>
              ) : (
                <>
                  <ImageIcon className="h-3.5 w-3.5 text-[#FFE066]" />
                  <span>معاينة صور المنتج (لم يُرفع ملف 3D GLB بعد)</span>
                </>
              )}
            </div>

            {has3DModel ? (
              <div className="relative h-[320px] w-full sm:h-[380px]">
                <div
                  ref={canvasHostRef}
                  className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
                />
                {loading3D && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F5F2EA]/85">
                    <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#DCE8DF] border-t-[#0E6431]" />
                    <p className="mt-2 text-xs font-extrabold text-[#0D5229]">
                      جاري تحميل المجسم ثلاثي الأبعاد (GLB)...
                    </p>
                  </div>
                )}

                {/* 3D Controls */}
                <div className="absolute bottom-3 left-3 z-10 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handle3DZoom(0.8)}
                    title="تكبير"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0D5229]/85 text-white shadow hover:bg-[#0D5229]"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handle3DZoom(1.25)}
                    title="تصغير"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0D5229]/85 text-white shadow hover:bg-[#0D5229]"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoSpin((v) => !v)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-3 py-2 text-[11px] font-black shadow',
                      autoSpin
                        ? 'bg-[#0E6431] text-white'
                        : 'bg-white text-[#123D32]'
                    )}
                  >
                    <RotateCw
                      className={cn('h-3.5 w-3.5', autoSpin && 'animate-spin')}
                    />
                    دوران 360°
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative flex h-[320px] w-full items-center justify-center overflow-hidden bg-[#F7F9F7] sm:h-[380px]">
                {photos[activePhotoIdx]?.image_url ? (
                  <img
                    src={photos[activePhotoIdx].image_url}
                    alt={product.title}
                    style={{ transform: `scale(${photoZoom})` }}
                    className="max-h-full max-w-full object-contain transition-transform duration-200"
                  />
                ) : (
                  <div className="text-center text-xs font-bold text-[#6B7E74]">
                    لا توجد صور إضافية لهذا المنتج
                  </div>
                )}

                {photos.length > 0 && (
                  <div className="absolute bottom-3 left-3 z-10 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPhotoZoom((z) => Math.min(2.2, z + 0.3))}
                      title="تكبير الصورة"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0D5229]/85 text-white shadow"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoZoom((z) => Math.max(1, z - 0.3))}
                      title="تصغير الصورة"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0D5229]/85 text-white shadow"
                    >
                      <ZoomOut className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Multi-angle Additional Photos Strip */}
          {photos.length > 0 && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {photos.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setActivePhotoIdx(idx);
                    setPhotoZoom(1);
                  }}
                  className={cn(
                    'h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition',
                    activePhotoIdx === idx
                      ? 'border-[#0E6431] shadow-sm'
                      : 'border-[#DCE8DF] opacity-80 hover:opacity-100'
                  )}
                >
                  <img
                    src={img.image_url}
                    alt={`${product.title} ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Left/Bottom Product Specs, Seller Info & Instant Buy Actions */}
        <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-latin text-2xl font-black text-[#0D5229]">
                {formatPrice(product.price, product.currency)}
              </p>
              <span
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-extrabold',
                  isSoldOut
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : availMeta.colorClass
                )}
              >
                {isSoldOut ? 'نفد المخزون / محجوز' : availMeta.label}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">
                الكمية المتاحة: <span className="font-latin">{product.quantity}</span>
              </Badge>
              <Badge variant="primary" className="gap-1">
                <StoreIcon className="h-3 w-3 text-[#FFE066]" />
                {store.owner?.full_name || store.name}
              </Badge>
            </div>

            {product.description ? (
              <div className="rounded-2xl border border-[#E5EFE8] bg-[#FAFDFB] p-3.5">
                <p className="mb-1 text-[11px] font-black text-[#0D5229]">
                  وصف ومواصفات المنتج
                </p>
                <p className="whitespace-pre-line text-xs leading-6 text-[#2B3D35]">
                  {product.description}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#6B7E74]">
                منتج معتمد متوفر لدى {store.name} في سوق سقطرى.
              </p>
            )}

            <div className="flex items-center gap-2 rounded-xl bg-[#EEF9F1] px-3 py-2 text-[11px] font-bold text-[#0D5229]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
              <span>
                يُحجز المخزون باسمك فوراً عند إتمام الطلب لضمان عدم بيعه لشخص آخر.
              </span>
            </div>
          </div>

          {/* Action Buttons: Buy Now + Add to Cart + Ask Seller */}
          <div className="space-y-2 border-t border-[#E6EFE9] pt-4">
            {isSoldOut ? (
              <Button variant="outline" disabled className="w-full">
                تم البيع / محجوز حالياً
              </Button>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  variant="primary"
                  onClick={() => {
                    onBuyNow(product);
                    onClose();
                  }}
                  icon={<Zap className="h-4 w-4 text-[#FFE066]" />}
                >
                  شراء الآن
                </Button>
                <Button
                  variant="accent"
                  onClick={() => {
                    onAddToCart(product);
                    onClose();
                  }}
                  icon={<ShoppingCart className="h-4 w-4" />}
                >
                  إضافة إلى السلة
                </Button>
              </div>
            )}

            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                onClose();
                onAskSeller(product);
              }}
              icon={<MessageSquare className="h-4 w-4 text-[#0E6431]" />}
            >
              اسأل البائع ({store.owner?.full_name || store.name})
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
