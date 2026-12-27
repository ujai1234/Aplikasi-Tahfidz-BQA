/**
 * High-precision Geolocation utilities for Tahfidz App
 */

export interface AccuratePositionOptions {
  /** Target accuracy in meters to immediately accept and resolve (default: 25m) */
  targetAccuracyMeters?: number;
  /** Max time to wait for a better satellite fix before settling with best sample (default: 5000ms) */
  maxWaitMs?: number;
  /** Hard timeout before giving up if no GPS signal in ms (default: 12000ms) */
  timeoutMs?: number;
  /** Callback fired whenever a new satellite sample is received */
  onProgress?: (coords: GeolocationCoordinates, currentAccuracy: number) => void;
}

export function getAccurateCurrentPosition(
  options: AccuratePositionOptions = {}
): Promise<GeolocationCoordinates> {
  const targetAccuracy = options.targetAccuracyMeters ?? 25;
  const maxWaitMs = options.maxWaitMs ?? 5000;
  const timeoutMs = options.timeoutMs ?? 12000;
  const onProgress = options.onProgress;

  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !navigator.geolocation || window.isSecureContext === false) {
      reject(new Error('GPS memerlukan browser yang mendukung lokasi dan koneksi HTTPS.'));
      return;
    }
    const gps = navigator.geolocation;
    let best: GeolocationCoordinates | undefined;
    let watch: number | undefined;
    let settle: ReturnType<typeof setTimeout> | undefined;
    let fallback = false;
    let done = false;

    function finish(coords?: GeolocationCoordinates, code = 3) {
      if (done) return;
      done = true;
      clearTimeout(deadline);
      clearTimeout(settle);
      if (watch !== undefined) gps.clearWatch(watch);
      if (coords) return resolve(coords);
      const message = code === 1 ? 'Izin lokasi ditolak. Izinkan lokasi presisi di pengaturan browser.'
        : code === 2 ? 'Lokasi tidak tersedia. Aktifkan GPS dan coba lagi di tempat terbuka.'
        : 'Pencarian lokasi habis waktu. Periksa GPS dan coba lagi.';
      reject(Object.assign(new Error(message), {
        code, type: code === 1 ? 'PERMISSION_DENIED' : code === 2 ? 'POSITION_UNAVAILABLE' : 'TIMEOUT',
      }));
    }

    function sample({ coords, timestamp }: GeolocationPosition) {
      if (done) return;
      const { latitude, longitude, accuracy } = coords;
      if (![latitude, longitude, accuracy, timestamp].every(Number.isFinite) ||
          Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy <= 0 ||
          Math.abs(Date.now() - timestamp) > 30000) return;
      if (!best || accuracy < best.accuracy) {
        best = coords;
        onProgress?.(coords, accuracy);
      }
      if (accuracy <= targetAccuracy) return finish(coords);
      settle ??= setTimeout(() => finish(best), maxWaitMs);
    }

    const settings = { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs };
    const deadline = setTimeout(() => finish(best), timeoutMs);
    function retry(error?: GeolocationPositionError) {
      if (done) return;
      if (error?.code === 1) return finish(undefined, 1);
      if (fallback || best) return;
      fallback = true;
      try {
        gps.getCurrentPosition(sample, err => finish(err.code === 1 ? undefined : best, err.code), settings);
      } catch {
        finish(best, 2);
      }
    }
    try {
      watch = gps.watchPosition(sample, retry, settings);
      if (done) gps.clearWatch(watch);
    } catch {
      retry();
    }
  });
}

export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaPhi = toRad(lat2 - lat1);
  const deltaLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
