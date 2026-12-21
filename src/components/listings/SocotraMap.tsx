import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Cloud,
  CloudRain,
  Compass,
  Crosshair,
  ExternalLink,
  Globe2,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Satellite,
  Thermometer,
  Wind,
} from 'lucide-react';
import { SOCOTRA_CENTER, SOCOTRA_DEFAULT_ZOOM, SECTIONS_META, STORE_KIND_LABELS } from '../../lib/constants';
import { cn, formatPrice, getPrimaryImageUrl } from '../../lib/utils';
import type { Listing, SectionType, Store } from '../../types/database';

type MapLayerMode = 'satellite_hd' | 'esri_satellite' | 'nasa_live' | 'streets';

interface SocotraLandmark {
  id: string;
  label: string;
  lat: number;
  lng: number;
  zoom: number;
}

const SOCOTRA_LANDMARKS: SocotraLandmark[] = [
  { id: 'island', label: 'كامل جزيرة سقطرى', lat: 12.5094, lng: 53.9234, zoom: 10 },
  { id: 'hadibo', label: 'حديبو (العاصمة)', lat: 12.6488, lng: 54.0189, zoom: 14 },
  { id: 'qalansiyah', label: 'قلنسية وبحيرة ديطوح', lat: 12.6895, lng: 53.4871, zoom: 14 },
  { id: 'airport', label: 'مطار سقطرى (موري)', lat: 12.6307, lng: 53.9058, zoom: 14 },
  { id: 'diksam', label: 'هضبة دكسم (دم الأخوين)', lat: 12.517, lng: 53.951, zoom: 13 },
  { id: 'arher', label: 'شاطئ وكثبان عرعر', lat: 12.5469, lng: 54.4555, zoom: 14 },
  { id: 'shoab', label: 'شاطئ شوعب', lat: 12.5675, lng: 53.368, zoom: 13 },
  { id: 'noged', label: 'سهل نوجد', lat: 12.345, lng: 53.928, zoom: 12 },
];

interface LiveSocotraWeather {
  temperature: number;
  windSpeed: number;
  cloudCover: number;
  updatedAt: string;
}

const PIN_COLORS: Partial<Record<SectionType | 'store' | 'featured', string>> = {
  lands: '#D97706',
  real_estate_sale: '#059669',
  real_estate_rent: '#0284C7',
  used: '#123D32',
  store: '#7C3AED',
  featured: '#E9A83A',
  tourism: '#0E7490',
  fishing: '#0369A1',
  agriculture: '#4D7C0F',
  restaurants: '#C2410C',
  services: '#15803D',
  jobs: '#1D4ED8',
  fashion: '#BE185D',
  electronics: '#2563EB',
};

const createColoredPinIcon = (bgColor: string, isStore = false) =>
  L.divIcon({
    className: 'socotra-map-pin',
    html: `<div style="
      width: 32px; height: 32px; border-radius: 50% 50% 50% 0;
      background: ${bgColor};
      border: 3px solid #FFFFFF;
      box-shadow: 0 4px 14px rgba(0,0,0,0.45);
      transform: rotate(-45deg);
      display: flex; align-items: center; justify-content: center;
    "><div style="width:${isStore ? '10px' : '9px'};height:${isStore ? '10px' : '9px'};border-radius:${isStore ? '3px' : '50%'};background:#FFFFFF;"></div></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });

const createPinIcon = (accent = false) =>
  createColoredPinIcon(accent ? '#E9A83A' : '#123D32', false);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const createGpsIcon = () =>
  L.divIcon({
    className: 'socotra-gps-pin',
    html: `<div style="
      width: 18px; height: 18px; border-radius: 50%;
      background: #0EA5E9; border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 6px rgba(14,165,233,0.32), 0 2px 8px rgba(0,0,0,0.4);
    "></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });

export interface MapFocusTarget {
  lat: number;
  lng: number;
  zoom?: number;
  markerKey?: string;
}

interface SocotraMapProps {
  latitude?: number | null;
  longitude?: number | null;
  interactive?: boolean;
  onSelectLocation?: (lat: number, lng: number) => void;
  listings?: Listing[];
  stores?: Store[];
  focusTarget?: MapFocusTarget | null;
  showLegend?: boolean;
  heightClass?: string;
  className?: string;
}

function formatSocotraClock(): string {
  try {
    return new Intl.DateTimeFormat('ar-YE', {
      timeZone: 'Asia/Aden',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toLocaleTimeString('ar-EG');
  }
}

export const SocotraMap: React.FC<SocotraMapProps> = ({
  latitude,
  longitude,
  interactive = false,
  onSelectLocation,
  listings,
  stores,
  focusTarget,
  showLegend = false,
  heightClass = 'h-72',
  className,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayersRef = useRef<L.LayerGroup | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);
  const singleMarkerRef = useRef<L.Marker | null>(null);
  const gpsMarkerRef = useRef<L.Marker | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByKeyRef = useRef<Map<string, L.Marker>>(new Map());

  const [layerMode, setLayerMode] = useState<MapLayerMode>('satellite_hd');
  const [liveRadarOn, setLiveRadarOn] = useState(false);
  const [radarFrameTime, setRadarFrameTime] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [socotraClock, setSocotraClock] = useState<string>(() => formatSocotraClock());
  const [weather, setWeather] = useState<LiveSocotraWeather | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number }>({
    lat: latitude ?? SOCOTRA_CENTER[0],
    lng: longitude ?? SOCOTRA_CENTER[1],
  });

  // Live Socotra local clock (UTC+3 / Asia/Aden)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSocotraClock(formatSocotraClock());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Fetch live real-time weather & cloud cover over Socotra Island
  useEffect(() => {
    let active = true;
    const targetLat = latitude ?? SOCOTRA_CENTER[0];
    const targetLng = longitude ?? SOCOTRA_CENTER[1];

    const loadWeather = async () => {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${targetLat.toFixed(
            4
          )}&longitude=${targetLng.toFixed(
            4
          )}&current=temperature_2m,wind_speed_10m,cloud_cover`
        );
        if (!res.ok) return;
        const json = await res.json();
        const curr = json?.current;
        if (!active || !curr) return;
        setWeather({
          temperature: Math.round(Number(curr.temperature_2m ?? 0)),
          windSpeed: Math.round(Number(curr.wind_speed_10m ?? 0)),
          cloudCover: Math.round(Number(curr.cloud_cover ?? 0)),
          updatedAt: formatSocotraClock(),
        });
      } catch {
        // Non-blocking live telemetry
      }
    };

    loadWeather();
    const refreshId = window.setInterval(loadWeather, 5 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(refreshId);
    };
  }, [latitude, longitude]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      latitude && longitude ? [latitude, longitude] : SOCOTRA_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: latitude && longitude ? 15 : SOCOTRA_DEFAULT_ZOOM,
      maxZoom: 20,
      scrollWheelZoom: true,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(map);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

    baseLayersRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      setCursorCoords({
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
      });
    });

    if (interactive && onSelectLocation) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        const roundedLat = Number(lat.toFixed(6));
        const roundedLng = Number(lng.toFixed(6));
        setCursorCoords({ lat: roundedLat, lng: roundedLng });
        onSelectLocation(roundedLat, roundedLng);
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayersRef.current = null;
      radarLayerRef.current = null;
      singleMarkerRef.current = null;
      gpsMarkerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Switch Real Satellite / NASA Live / ArcGIS / Streets base layers
  useEffect(() => {
    const map = mapRef.current;
    const baseGroup = baseLayersRef.current;
    if (!map || !baseGroup) return;

    baseGroup.clearLayers();

    if (layerMode === 'satellite_hd') {
      // Real high-resolution satellite photography + crisp Arabic Socotra labels
      L.tileLayer(
        'https://mt{s}.google.com/vt/lyrs=y&hl=ar&x={x}&y={y}&z={z}',
        {
          subdomains: ['0', '1', '2', '3'],
          maxZoom: 20,
          attribution: 'تصوير قمر صناعي حقيقي • Socotra Satellite HD',
        }
      ).addTo(baseGroup);
    } else if (layerMode === 'esri_satellite') {
      // Esri World Imagery HD Satellite + Boundaries & Places overlay
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          attribution: 'Esri World Imagery • Maxar / Earthstar Geographics',
        }
      ).addTo(baseGroup);
      L.tileLayer(
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          opacity: 0.9,
        }
      ).addTo(baseGroup);
    } else if (layerMode === 'nasa_live') {
      // Real-time orbital True-Color satellite pass from NASA VIIRS SNPP (includes live clouds over Socotra)
      L.tileLayer(
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
        {
          maxNativeZoom: 9,
          maxZoom: 12,
          attribution: 'NASA GIBS VIIRS SNPP Real-Time Satellite',
        }
      ).addTo(baseGroup);
      L.tileLayer(
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 12,
          opacity: 0.85,
        }
      ).addTo(baseGroup);

      // Zoom out gently to orbital resolution so the entire Socotra archipelago & live cloud cover look crisp
      if (map.getZoom() > 9) {
        map.setView(SOCOTRA_CENTER, 8, { animate: true });
      }
    } else {
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(baseGroup);
    }
  }, [layerMode]);

  // Live Real-Time Weather Radar Overlay (RainViewer updated every 10 minutes)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const removeRadar = () => {
      if (radarLayerRef.current) {
        radarLayerRef.current.remove();
        radarLayerRef.current = null;
      }
    };

    if (!liveRadarOn) {
      removeRadar();
      setRadarFrameTime(null);
      return;
    }

    let cancelled = false;
    const loadLiveRadar = async () => {
      try {
        const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const frames = data?.radar?.past ?? [];
        const latest = frames[frames.length - 1];
        if (!latest?.path || !data?.host || cancelled) return;

        removeRadar();
        radarLayerRef.current = L.tileLayer(
          `${data.host}${latest.path}/256/{z}/{x}/{y}/2/1_1.png`,
          {
            opacity: 0.65,
            maxNativeZoom: 7,
            maxZoom: 18,
            zIndex: 350,
            attribution: 'RainViewer Live Weather Radar',
          }
        ).addTo(map);

        if (latest.time) {
          const formatted = new Intl.DateTimeFormat('ar-YE', {
            timeZone: 'Asia/Aden',
            hour: '2-digit',
            minute: '2-digit',
          }).format(new Date(latest.time * 1000));
          setRadarFrameTime(formatted);
        }
      } catch {
        // Silent fail if offline
      }
    };

    loadLiveRadar();
    const interval = window.setInterval(loadLiveRadar, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      removeRadar();
    };
  }, [liveRadarOn]);

  // Update single pin (detail page or picker mode)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || listings || stores) return;

    if (latitude && longitude) {
      setCursorCoords({ lat: latitude, lng: longitude });
      if (singleMarkerRef.current) {
        singleMarkerRef.current.setLatLng([latitude, longitude]);
      } else {
        singleMarkerRef.current = L.marker([latitude, longitude], {
          icon: createPinIcon(interactive),
        }).addTo(map);
      }
      map.setView([latitude, longitude], Math.max(map.getZoom(), 14), {
        animate: true,
      });
    } else if (singleMarkerRef.current) {
      singleMarkerRef.current.remove();
      singleMarkerRef.current = null;
    }
  }, [latitude, longitude, interactive, listings]);

  // Update multiple pins (listings + stores explorer view)
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer || (!listings && !stores)) return;

    layer.clearLayers();
    markerByKeyRef.current.clear();
    const bounds: [number, number][] = [];

    for (const item of listings ?? []) {
      const lat = item.latitude ?? item.region?.latitude;
      const lng = item.longitude ?? item.region?.longitude;
      if (!lat || !lng) continue;

      bounds.push([lat, lng]);
      const pinColor = PIN_COLORS[item.section_type] || '#123D32';
      const marker = L.marker([lat, lng], {
        icon: createColoredPinIcon(pinColor, false),
      });

      const safeTitle = escapeHtml(item.title);
      const safeId = encodeURIComponent(item.id);
      const secLabel = escapeHtml(SECTIONS_META[item.section_type]?.titleAr || '');
      const regionLabel = escapeHtml(item.region?.name_ar || 'سقطرى');
      const imgUrl = getPrimaryImageUrl(item.images);
      const imgBlock = imgUrl
        ? `<img src="${escapeHtml(imgUrl)}" alt="${safeTitle}" style="width:100%;height:96px;object-fit:cover;border-radius:10px;margin-bottom:8px;" />`
        : '';

      const popupHtml = `
        <div dir="rtl" style="width:220px;font-family:Tajawal,sans-serif;">
          ${imgBlock}
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span style="background:${pinColor};color:#fff;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;">${secLabel}</span>
            <span style="color:#616E6A;font-size:10px;font-weight:700;">${regionLabel}</span>
          </div>
          <div style="font-weight:800;color:#123D32;margin-bottom:4px;font-size:13px;line-height:1.35;">${safeTitle}</div>
          <div style="font-weight:900;color:#208568;margin-bottom:8px;font-size:13px;font-family:Inter,Tajawal,sans-serif;">${escapeHtml(formatPrice(item.price, item.currency))}</div>
          <a href="/listings/${safeId}" style="display:block;text-align:center;background:#123D32;color:#fff;padding:6px 10px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:800;">عرض التفاصيل الكاملة</a>
        </div>
      `;
      marker.bindPopup(popupHtml, { maxWidth: 250 });
      marker.addTo(layer);
      markerByKeyRef.current.set(`listing:${item.id}`, marker);
    }

    for (const st of stores ?? []) {
      const lat = st.latitude ?? st.region?.latitude;
      const lng = st.longitude ?? st.region?.longitude;
      if (!lat || !lng) continue;

      bounds.push([lat, lng]);
      const marker = L.marker([lat, lng], {
        icon: createColoredPinIcon(PIN_COLORS.store ?? '#7C3AED', true),
      });

      const safeName = escapeHtml(st.name);
      const safeSlug = encodeURIComponent(st.slug);
      const kindLabel = escapeHtml(STORE_KIND_LABELS[st.store_kind] || 'متجر');
      const regionLabel = escapeHtml(st.region?.name_ar || 'سقطرى');
      const logoBlock = st.cover_url || st.logo_url
        ? `<img src="${escapeHtml(st.cover_url || st.logo_url || '')}" alt="${safeName}" style="width:100%;height:88px;object-fit:cover;border-radius:10px;margin-bottom:8px;" />`
        : '';

      const popupHtml = `
        <div dir="rtl" style="width:220px;font-family:Tajawal,sans-serif;">
          ${logoBlock}
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span style="background:#7C3AED;color:#fff;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;">${kindLabel}</span>
            <span style="color:#616E6A;font-size:10px;font-weight:700;">${regionLabel}</span>
          </div>
          <div style="font-weight:800;color:#123D32;margin-bottom:6px;font-size:13px;">${safeName}${st.is_verified ? ' ✓' : ''}</div>
          <a href="/store/${safeSlug}" style="display:block;text-align:center;background:#7C3AED;color:#fff;padding:6px 10px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:800;">زيارة المتجر / المكتب</a>
        </div>
      `;
      marker.bindPopup(popupHtml, { maxWidth: 250 });
      marker.addTo(layer);
      markerByKeyRef.current.set(`store:${st.id}`, marker);
    }

    if (bounds.length > 0 && !focusTarget) {
      map.fitBounds(bounds, { padding: [46, 46], maxZoom: 13 });
    }
  }, [listings, stores]);

  // Smooth fly-to focusTarget & open popup when user picks an item from sidebar
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.flyTo([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 15, {
      duration: 1.0,
    });
    setCursorCoords({ lat: focusTarget.lat, lng: focusTarget.lng });
    if (focusTarget.markerKey) {
      const m = markerByKeyRef.current.get(focusTarget.markerKey);
      if (m) {
        window.setTimeout(() => {
          m.openPopup();
        }, 450);
      }
    }
  }, [focusTarget]);

  // Resize Leaflet smoothly when toggling fullscreen
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const id = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => window.clearTimeout(id);
  }, [isFullscreen]);

  const handleLocateGps = () => {
    const map = mapRef.current;
    if (!map || !navigator.geolocation) {
      setGpsError('جهازك لا يدعم تحديد الموقع المباشر GPS');
      return;
    }
    setLocatingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCursorCoords({ lat, lng });

        if (gpsMarkerRef.current) {
          gpsMarkerRef.current.setLatLng([lat, lng]);
        } else {
          gpsMarkerRef.current = L.marker([lat, lng], {
            icon: createGpsIcon(),
          })
            .bindPopup(
              '<div dir="rtl" style="font-family:Tajawal,sans-serif;font-weight:800;color:#123D32;font-size:12px;">موقعك الحالي عبر GPS</div>'
            )
            .addTo(map);
        }

        map.flyTo([lat, lng], 16, { duration: 1.2 });
        if (interactive && onSelectLocation) {
          onSelectLocation(lat, lng);
        }
        setLocatingGps(false);
      },
      () => {
        setGpsError('تعذر الوصول لموقعك GPS — تأكد من السماح بصلاحية الموقع');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleJumpLandmark = (landmarkId: string) => {
    const lm = SOCOTRA_LANDMARKS.find((l) => l.id === landmarkId);
    const map = mapRef.current;
    if (!lm || !map) return;
    map.flyTo([lm.lat, lm.lng], layerMode === 'nasa_live' ? Math.min(lm.zoom, 9) : lm.zoom, {
      duration: 1.1,
    });
    setCursorCoords({ lat: lm.lat, lng: lm.lng });
  };

  const googleEarthUrl = `https://www.google.com/maps/@${cursorCoords.lat},${cursorCoords.lng},16z/data=!3m1!1e3`;

  return (
    <div
      ref={wrapperRef}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-2xl border border-[#DCE4DF] bg-[#0B1F1A] shadow-soft transition-all',
        isFullscreen
          ? 'fixed inset-3 z-[9999] h-auto rounded-3xl shadow-2xl'
          : heightClass,
        className
      )}
    >
      {/* Top Satellite Control Overlay */}
      <div className="pointer-events-none absolute inset-x-2 top-2 z-[500] flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:inset-x-2.5 sm:top-2.5">
        {/* Right: Live Badge + Quick Jump Landmark */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0D2B23]/90 px-2 py-1 text-[10px] font-extrabold text-white shadow-md backdrop-blur-sm border border-white/15 sm:px-2.5 sm:py-1.5 sm:text-[11px]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <Satellite className="h-3.5 w-3.5 text-[#E9A83A]" />
            <span className="hidden sm:inline">قمر صناعي مباشر • سقطرى</span>
            <span className="sm:hidden">مباشر • سقطرى</span>
          </div>

          <select
            aria-label="الانتقال إلى منطقة في سقطرى"
            defaultValue="island"
            onChange={(e) => handleJumpLandmark(e.target.value)}
            className="shrink-0 rounded-xl border border-white/20 bg-[#0D2B23]/90 px-2 py-1 text-[10px] font-bold text-white shadow-md backdrop-blur-sm focus:border-[#E9A83A] focus:outline-none sm:px-2.5 sm:py-1.5 sm:text-[11px]"
          >
            {SOCOTRA_LANDMARKS.map((lm) => (
              <option key={lm.id} value={lm.id} className="bg-[#123D32] text-white">
                📍 {lm.label}
              </option>
            ))}
          </select>
        </div>

        {/* Left: Satellite Layer Switcher + Live Radar + GPS + Fullscreen */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          <div className="inline-flex shrink-0 items-center rounded-xl border border-white/15 bg-[#0D2B23]/90 p-0.5 text-[10px] font-bold text-white shadow-md backdrop-blur-sm sm:text-[11px]">
            <button
              type="button"
              onClick={() => setLayerMode('satellite_hd')}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-2 py-1 transition',
                layerMode === 'satellite_hd'
                  ? 'bg-[#E9A83A] text-[#123D32] font-extrabold'
                  : 'text-white/85 hover:bg-white/10'
              )}
              title="تصوير قمر صناعي حقيقي عالي الدقة مع أسماء مناطق سقطرى بالعربية"
            >
              <Satellite className="h-3.5 w-3.5" />
              <span>قمر HD</span>
            </button>
            <button
              type="button"
              onClick={() => setLayerMode('esri_satellite')}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-2 py-1 transition',
                layerMode === 'esri_satellite'
                  ? 'bg-[#E9A83A] text-[#123D32] font-extrabold'
                  : 'text-white/85 hover:bg-white/10'
              )}
              title="تصوير القمر الصناعي ArcGIS World Imagery"
            >
              <Globe2 className="h-3.5 w-3.5" />
              <span>ArcGIS</span>
            </button>
            <button
              type="button"
              onClick={() => setLayerMode('nasa_live')}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-2 py-1 transition',
                layerMode === 'nasa_live'
                  ? 'bg-[#E9A83A] text-[#123D32] font-extrabold'
                  : 'text-white/85 hover:bg-white/10'
              )}
              title="بث القمر الصناعي المباشر اليومي من ناسا VIIRS True-Color"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>NASA مباشر</span>
            </button>
            <button
              type="button"
              onClick={() => setLayerMode('streets')}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-2 py-1 transition',
                layerMode === 'streets'
                  ? 'bg-[#E9A83A] text-[#123D32] font-extrabold'
                  : 'text-white/85 hover:bg-white/10'
              )}
              title="خريطة الطرق والمخطط"
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">طرق</span>
            </button>
          </div>

          {/* Live Weather Radar Toggle */}
          <button
            type="button"
            onClick={() => setLiveRadarOn((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold shadow-md backdrop-blur-sm transition',
              liveRadarOn
                ? 'border-sky-300 bg-sky-500 text-white'
                : 'border-white/15 bg-[#0D2B23]/90 text-white hover:bg-[#195344]'
            )}
            title="تشغيل طبقة رادار الطقس والسحب المباشر (تحديث كل 10 دقائق)"
          >
            <CloudRain className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {liveRadarOn
                ? radarFrameTime
                  ? `رادار ${radarFrameTime}`
                  : 'الرادار نشط'
                : 'رادار مباشر'}
            </span>
          </button>

          {/* GPS Locate Me */}
          <button
            type="button"
            onClick={handleLocateGps}
            disabled={locatingGps}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#0D2B23]/90 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-md backdrop-blur-sm transition hover:bg-[#208568] disabled:opacity-60"
            title="تحديد موقعك الحقيقي الآن عبر GPS"
          >
            <Crosshair className={cn('h-3.5 w-3.5 text-[#E9A83A]', locatingGps && 'animate-spin')} />
            <span className="hidden md:inline">موقعي GPS</span>
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-[#0D2B23]/90 p-1.5 text-white shadow-md backdrop-blur-sm transition hover:bg-[#208568]"
            title={isFullscreen ? 'تصغير الخريطة' : 'ملء الشاشة'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Interactive Picker Helper Pill */}
      {interactive && (
        <div className="pointer-events-none absolute top-14 right-2.5 z-[450] rounded-xl border border-[#E9A83A]/50 bg-[#123D32]/90 px-3 py-1.5 text-[11px] font-extrabold text-[#FDF5E6] shadow-md backdrop-blur-sm">
          انقر على أي نقطة في التصوير الفضائي لتحديد الموقع الدقيق، أو اضغط «موقعي GPS»
        </div>
      )}

      {gpsError && (
        <div className="absolute top-14 left-2.5 z-[450] rounded-xl bg-red-600/95 px-3 py-1.5 text-[11px] font-bold text-white shadow-md">
          {gpsError}
        </div>
      )}

      {/* Map Canvas */}
      <div ref={containerRef} className="min-h-0 flex-1 w-full" />

      {/* Optional Pin Legend */}
      {showLegend && (
        <div className="pointer-events-none absolute bottom-11 right-2.5 z-[450] hidden flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-[#0D2B23]/90 px-3 py-1.5 text-[11px] font-bold text-white shadow-md backdrop-blur-sm sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706] ring-2 ring-white" />
            أراضي
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669] ring-2 ring-white" />
            عقار للبيع
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7] ring-2 ring-white" />
            للإيجار
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#123D32] ring-2 ring-white" />
            المستعمل
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#7C3AED] ring-2 ring-white" />
            متاجر ومكاتب
          </span>
        </div>
      )}

      {/* Bottom Real-Time Socotra Satellite Telemetry Bar */}
      <div className="z-[450] flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0B231D] px-3 py-1.5 text-[11px] text-white/90">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-latin font-bold text-[#E9A83A]">
            {cursorCoords.lat.toFixed(5)}°N, {cursorCoords.lng.toFixed(5)}°E
          </span>
          <span className="text-white/50">|</span>
          <span className="font-bold text-emerald-300">
            توقيت سقطرى: <span className="font-latin">{socotraClock}</span>
          </span>
          {weather && (
            <>
              <span className="hidden sm:inline text-white/50">|</span>
              <span className="hidden sm:inline-flex items-center gap-1 font-bold">
                <Thermometer className="h-3.5 w-3.5 text-[#E9A83A]" />
                <span className="font-latin">{weather.temperature}°C</span>
              </span>
              <span className="hidden md:inline-flex items-center gap-1 font-bold">
                <Cloud className="h-3.5 w-3.5 text-sky-300" />
                سحب <span className="font-latin">{weather.cloudCover}%</span>
              </span>
              <span className="hidden md:inline-flex items-center gap-1 font-bold">
                <Wind className="h-3.5 w-3.5 text-emerald-300" />
                رياح <span className="font-latin">{weather.windSpeed}</span> كم/س
              </span>
            </>
          )}
        </div>

        <a
          href={googleEarthUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-bold text-[#E9A83A] transition hover:text-white"
        >
          <span>فتح القمر الصناعي في Google</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
};
