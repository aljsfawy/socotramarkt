import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Building2,
  LocateFixed,
  Search,
  Store as StoreIcon,
} from 'lucide-react';
import { fetchApprovedStores } from '../services/storesService';
import { fetchRegions } from '../services/metaService';
import { useSeo } from '../hooks/useSeo';
import { useToast } from '../contexts/ToastContext';
import {
  formatDistanceAr,
  haversineKm,
  requestUserLocation,
  type GeoPoint,
} from '../lib/geo';
import type { BusinessType, Region, Store, StoreKind } from '../types/database';
import { BUSINESS_TYPE_LABELS } from '../lib/constants';
import { StoreCard } from '../components/stores/StoreCard';
import { Button } from '../components/ui/Button';
import { AnimatedTabs } from '../components/ui/AnimatedTabs';
import { ListingGridSkeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import {
  PageTransition,
  StaggerCard,
  StaggerGrid,
} from '../components/motion/MotionPrimitives';

export const StoresDirectoryPage: React.FC = () => {
  useSeo({
    title: 'متاجر ومكاتب عقارية في جزيرة سقطرى – اليمن',
    description:
      'دليل المتاجر الإلكترونية والمكاتب العقارية المعتمدة والموثقة في جزيرة سقطرى – اليمن (حديبو، قلنسية، دكسم). افتح متجرك أو سجّل مكتبك العقاري مجاناً.',
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const initialKind = (searchParams.get('kind') as StoreKind | '') || '';

  const [kind, setKind] = useState<'all' | StoreKind>(initialKind || 'all');
  const [query, setQuery] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType | ''>('');
  const [regionId, setRegionId] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [regions, setRegions] = useState<Region[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLoc, setUserLoc] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const toast = useToast();

  useEffect(() => {
    fetchRegions().then(setRegions).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const list = await fetchApprovedStores({
          query,
          store_kind: kind === 'all' ? '' : kind,
          business_type: businessType,
          region_id: regionId,
          verified_only: verifiedOnly,
        });
        if (active) setStores(list);
      } catch {
        if (active) setStores([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, kind, businessType, regionId, verifiedOnly]);

  const handleKindChange = (next: 'all' | StoreKind) => {
    setKind(next);
    if (next === 'all') setSearchParams({});
    else setSearchParams({ kind: next });
  };

  const handleToggleNearby = async () => {
    if (userLoc) {
      setUserLoc(null);
      return;
    }
    setLocating(true);
    try {
      const loc = await requestUserLocation();
      setUserLoc(loc);
      toast.success('تم تحديد موقعك وترتيب المتاجر والمكاتب من الأقرب إليك!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر تحديد موقعك');
    } finally {
      setLocating(false);
    }
  };

  const displayedStores = useMemo(() => {
    if (!userLoc) {
      return stores.map((store) => ({ store, distanceKm: null as number | null }));
    }
    return stores
      .map((store) => {
        const lat = store.latitude ?? store.region?.latitude ?? null;
        const lng = store.longitude ?? store.region?.longitude ?? null;
        const distanceKm =
          lat !== null && lng !== null ? haversineKm(userLoc, { lat, lng }) : null;
        return { store, distanceKm };
      })
      .sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
  }, [stores, userLoc]);

  return (
    <PageTransition className="container-market py-8">
      {/* Signature Scenic Socotra Stores Banner */}
      <div className="relative mb-8 overflow-hidden rounded-[28px] bg-[#0B5D28] text-white shadow-[0_14px_34px_rgba(16,115,53,0.22)]">
        <img
          src="/sections/socotra-banner.jpg"
          alt="دليل متاجر سقطرى"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[20%_35%] opacity-35"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(11,93,40,0.92) 0%, rgba(21,127,55,0.82) 55%, rgba(46,169,63,0.72) 100%)',
          }}
        />
        <div className="relative z-10 flex flex-col justify-between gap-6 p-7 sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-extrabold text-[#FFE07D] backdrop-blur-sm">
              <StoreIcon className="h-3.5 w-3.5" />
              دليل المتاجر والمكاتب العقارية في سقطرى
            </span>
            <h1 className="mt-3 text-2xl font-black sm:text-4xl">
              متاجر ومكاتب موثوقة في جزيرة سقطرى
            </h1>
            <p className="mt-2 text-sm font-medium leading-relaxed text-white/90">
              تصفّح المتاجر التجارية، التجار المحترفين، والمكاتب العقارية المعتمدة،
              وتابع متاجرك المفضلة وتواصل معها مباشرة.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/stores/new?kind=business_store">
              <Button variant="accent" size="lg" icon={<StoreIcon className="h-4 w-4" />}>
                افتح متجرك الآن
              </Button>
            </Link>
            <Link to="/stores/new?kind=real_estate_office">
              <Button
                variant="ghost"
                size="lg"
                className="rounded-full border border-white/35 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 hover:text-white"
                icon={<Building2 className="h-4 w-4" />}
              >
                سجّل مكتبك العقاري
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="surface-card mb-6 space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AnimatedTabs
            layoutId="stores-kind-tab"
            activeTab={kind}
            onChange={handleKindChange}
            tabs={[
              { id: 'all', label: 'الكل' },
              { id: 'business_store', label: 'المتاجر التجارية' },
              { id: 'real_estate_office', label: 'المكاتب العقارية' },
              { id: 'professional_seller', label: 'التجار المحترفون' },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleNearby}
              disabled={locating}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
                userLoc
                  ? 'border-[#123D32] bg-[#123D32] text-white'
                  : 'border-[#DCE4DF] bg-[#F6F7F5] text-[#123D32] hover:border-[#208568]'
              }`}
            >
              <LocateFixed className={`h-4 w-4 ${userLoc ? 'text-[#E9A83A]' : 'text-[#208568]'}`} />
              {locating ? 'جاري تحديد الموقع...' : userLoc ? 'الأقرب إليّ ✓' : 'المتاجر الأقرب إليّ'}
            </button>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#DCE4DF] bg-[#FDF5E6]/60 px-3.5 py-2 text-xs font-bold text-[#123D32]">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 accent-[#123D32]"
              />
              <BadgeCheck className="h-4 w-4 text-[#208568]" />
              المتاجر الموثقة فقط
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#616E6A]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم المتجر أو المكتب..."
              className="input-field pr-9"
            />
          </div>

          <select
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value as BusinessType | '')}
            className="input-field"
          >
            <option value="">جميع الأنشطة التجارية</option>
            {(Object.keys(BUSINESS_TYPE_LABELS) as BusinessType[]).map((bt) => (
              <option key={bt} value={bt}>
                {BUSINESS_TYPE_LABELS[bt]}
              </option>
            ))}
          </select>

          <select
            value={regionId}
            onChange={(e) => setRegionId(e.target.value)}
            className="input-field"
          >
            <option value="">جميع مناطق سقطرى</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name_ar}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <ListingGridSkeleton count={6} />
      ) : stores.length === 0 ? (
        <EmptyState
          icon={<StoreIcon className="h-8 w-8" />}
          title="لا توجد متاجر أو مكاتب مطابقة حالياً"
          description="كن من أوائل أصحاب المتاجر والمكاتب العقارية المعتمدة في سوق سقطرى وافتح صفحتك المستقلة اليوم."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/stores/new?kind=business_store">
                <Button variant="primary">افتح متجرك الآن</Button>
              </Link>
              <Link to="/stores/new?kind=real_estate_office">
                <Button variant="outline">سجّل مكتبك العقاري</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <StaggerGrid className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {displayedStores.map(({ store, distanceKm }) => (
            <StaggerCard key={store.id}>
              <div className="relative h-full">
                {distanceKm !== null && (
                  <div className="pointer-events-none absolute top-3 left-3 z-20 inline-flex items-center gap-1 rounded-full bg-[#123D32]/90 px-2.5 py-1 text-[11px] font-extrabold text-[#E9A83A] shadow-md backdrop-blur-sm">
                    <LocateFixed className="h-3 w-3" />
                    يبعد {formatDistanceAr(distanceKm)}
                  </div>
                )}
                <StoreCard store={store} />
              </div>
            </StaggerCard>
          ))}
        </StaggerGrid>
      )}
    </PageTransition>
  );
};
