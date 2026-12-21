export interface GeoPoint {
  lat: number;
  lng: number;
}

/**
 * Great-circle Haversine distance in kilometers between two GPS points.
 */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Human-friendly Arabic distance badge ("420 م" or "3.4 كم")
 */
export function formatDistanceAr(km: number): string {
  if (!Number.isFinite(km) || km < 0) return '';
  if (km < 1) {
    const meters = Math.max(10, Math.round(km * 1000));
    return `${meters} م`;
  }
  if (km < 10) {
    return `${km.toFixed(1)} كم`;
  }
  return `${Math.round(km)} كم`;
}

/**
 * Request the user's live GPS coordinates cleanly with a sensible timeout.
 */
export function requestUserLocation(): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('المتصفح أو الجهاز لا يدعم تحديد الموقع الجغرافي (GPS)'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('يرجى السماح بصلاحية الموقع (GPS) لعرض الأقرب إليك'));
        } else {
          reject(new Error('تعذر تحديد موقعك حالياً، تأكد من تفعيل الـ GPS'));
        }
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 }
    );
  });
}
