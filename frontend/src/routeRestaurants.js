import polyline from '@mapbox/polyline';

/** Decode the provider's ordered step geometry without inventing a straight route. */
export function routePoints(route) {
  return (route?.polylines || []).flatMap(line => {
    try { return polyline.decode(line).filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng)); }
    catch { return []; }
  });
}

const km = (a, b) => {
  const dy = (a[0] - b[0]) * 111.195;
  const dx = (a[1] - b[1]) * 111.195 * Math.cos((a[0] + b[0]) * Math.PI / 360);
  return Math.hypot(dx, dy);
};

/** Sample up to four equally spaced points along the returned route, not the straight line. */
export function routeSamples(points) {
  if (points.length < 2) return [];
  const cumulative = [0];
  for (let i = 1; i < points.length; i++) cumulative.push(cumulative[i - 1] + km(points[i - 1], points[i]));
  const total = cumulative.at(-1);
  if (total <= 0) return [];
  return [0, 0.25, 0.5, 0.75].map(fraction => {
    const target = fraction * total;
    let i = cumulative.findIndex(distance => distance >= target);
    if (i <= 0) return points[0];
    const length = cumulative[i] - cumulative[i - 1];
    const t = length ? (target - cumulative[i - 1]) / length : 0;
    return [points[i - 1][0] + t * (points[i][0] - points[i - 1][0]), points[i - 1][1] + t * (points[i][1] - points[i - 1][1])];
  });
}

/** Approximate straight-line proximity to route and progression; not a driving detour. */
export function routeProximity(item, points) {
  const lat = item.lat, lng = item.lng;
  let best = Infinity, progress = 0, cumulative = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i], sx = 111.195 * Math.cos(lat * Math.PI / 180), sy = 111.195;
    const x1 = (a[1] - lng) * sx, y1 = (a[0] - lat) * sy;
    const dx = (b[1] - a[1]) * sx, dy = (b[0] - a[0]) * sy;
    const length = Math.hypot(dx, dy);
    const t = length ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / (length * length))) : 0;
    const distance = Math.hypot(x1 + t * dx, y1 + t * dy);
    if (distance < best) { best = distance; progress = cumulative + t * length; }
    cumulative += length;
  }
  return { distance: best, progress };
}

/** Separate and de-duplicate restaurants; sorting is geographic, not a quality score. */
export function rankRestaurants(destinationResults, routeResults, points, destination) {
  const valid = item => Number.isFinite(item.lat) && Number.isFinite(item.lng) && typeof item.title === 'string';
  const key = item => `${item.title.trim()}|${item.lat.toFixed(4)}|${item.lng.toFixed(4)}`;
  const unique = items => [...new Map(items.filter(valid).map(item => [key(item), item])).values()];
  const dest = unique(destinationResults).map(item => ({ ...item, distance: km([item.lat, item.lng], destination) })).filter(item => item.distance <= 15).sort((a, b) => a.distance - b.distance).slice(0, 20);
  const destKeys = new Set(dest.map(key));
  const along = unique(routeResults).filter(item => !destKeys.has(key(item))).map(item => ({ ...item, ...routeProximity(item, points) })).filter(item => item.distance <= 5).sort((a, b) => a.progress - b.progress || a.distance - b.distance).slice(0, 20);
  return { destination: dest, along };
}
