export type LatLonPoint = [number, number];

const EARTH_RADIUS_M = 6371000;

/** Returns great-circle distance in meters between two [lat, lon] points. */
export function haversineMeters(a: LatLonPoint, b: LatLonPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Resamples a road polyline so consecutive points are evenly spaced while
 * preserving every road vertex/corner along the route.
 */
export function resampleRoute(
  coords: LatLonPoint[],
  targetSteps = 42
): LatLonPoint[] {
  if (coords.length <= 1) return coords;

  let totalMeters = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    totalMeters += haversineMeters(coords[i], coords[i + 1]);
  }

  if (totalMeters < 5) {
    return coords;
  }

  const maxStepMeters = Math.max(12, totalMeters / Math.max(10, targetSteps));
  const result: LatLonPoint[] = [coords[0]];

  for (let i = 0; i < coords.length - 1; i++) {
    const start = coords[i];
    const end = coords[i + 1];
    const segDist = haversineMeters(start, end);

    if (segDist < 0.5) continue;

    const subdivisions = Math.max(1, Math.ceil(segDist / maxStepMeters));
    for (let s = 1; s <= subdivisions; s++) {
      const t = s / subdivisions;
      result.push([
        start[0] + (end[0] - start[0]) * t,
        start[1] + (end[1] - start[1]) * t,
      ]);
    }
  }

  return result;
}

/**
 * Projects [lat, lon] onto segment AB using cos(lat)-scaled planar geometry.
 * Returns parameter t in [0, 1], projected [lat, lon], and distance in meters.
 */
function projectPointOnSegment(
  p: LatLonPoint,
  a: LatLonPoint,
  b: LatLonPoint
): { t: number; point: LatLonPoint; distMeters: number } {
  const cosLat = Math.cos((a[0] * Math.PI) / 180) || 1;
  const ax = a[1] * cosLat;
  const ay = a[0];
  const bx = b[1] * cosLat;
  const by = b[0];
  const px = p[1] * cosLat;
  const py = p[0];

  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;

  let t = 0;
  if (lenSq > 1e-14) {
    t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }

  const proj: LatLonPoint = [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  const distMeters = haversineMeters(p, proj);

  return { t, point: proj, distMeters };
}

/**
 * Splits a route at the driver's live position so completed segments behind the
 * driver are removed and only the remaining path ahead stays drawn.
 */
export function splitRemainingRoute(
  coords: LatLonPoint[],
  driverLat: number,
  driverLon: number,
  minSegmentHint = 0
): { remaining: LatLonPoint[]; segmentIndex: number } {
  if (coords.length < 2) {
    return { remaining: coords, segmentIndex: 0 };
  }

  const driverPos: LatLonPoint = [driverLat, driverLon];
  const finalDest = coords[coords.length - 1];

  if (haversineMeters(driverPos, finalDest) <= 10) {
    return { remaining: [], segmentIndex: coords.length - 2 };
  }

  const startIdx = Math.max(0, Math.min(minSegmentHint, coords.length - 2));

  let bestIdx = startIdx;
  let bestDist = Infinity;
  let bestT = 0;

  // Prefer searching forward from minSegmentHint so overlapping loops stay monotonic
  for (let i = startIdx; i < coords.length - 1; i++) {
    const proj = projectPointOnSegment(driverPos, coords[i], coords[i + 1]);
    if (proj.distMeters < bestDist) {
      bestDist = proj.distMeters;
      bestIdx = i;
      bestT = proj.t;
    }
  }

  // If driver moved well off-route relative to forward segments, scan entire route
  if (bestDist > 120 && startIdx > 0) {
    for (let i = 0; i < coords.length - 1; i++) {
      const proj = projectPointOnSegment(driverPos, coords[i], coords[i + 1]);
      if (proj.distMeters < bestDist) {
        bestDist = proj.distMeters;
        bestIdx = i;
        bestT = proj.t;
      }
    }
  }

  if (bestIdx === coords.length - 2 && bestT >= 0.98) {
    return { remaining: [], segmentIndex: bestIdx };
  }

  const remaining: LatLonPoint[] = [driverPos, ...coords.slice(bestIdx + 1)];
  return { remaining, segmentIndex: bestIdx };
}
