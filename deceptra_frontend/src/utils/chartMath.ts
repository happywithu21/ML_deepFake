export interface ChartXYPoint {
  x: number;
  y: number;
}

/**
 * Computes clean integer Y-axis ticks and upper bound adapted to actual data range
 * so empty or low-volume accounts do not pin to an oversized static scale.
 */
export function computeAdaptiveAxis(maxDataValue: number): { maxY: number; ticks: number[] } {
  const safeMax = Math.max(0, maxDataValue);
  if (safeMax <= 4) {
    return { maxY: 4, ticks: [0, 1, 2, 3, 4] };
  }
  if (safeMax <= 8) {
    return { maxY: 8, ticks: [0, 2, 4, 6, 8] };
  }
  if (safeMax <= 20) {
    return { maxY: 20, ticks: [0, 5, 10, 15, 20] };
  }

  const rawStep = safeMax / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  const niceFactor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 4 ? 4 : normalized <= 5 ? 5 : 10;
  const step = Math.ceil(niceFactor * magnitude);
  const maxY = step * 4;

  return {
    maxY,
    ticks: [0, step, step * 2, step * 3, maxY]
  };
}

/**
 * Generates a smooth monotone cubic Hermite SVG path that never overshoots zero-baselines.
 */
export function buildMonotonicSplinePath(pts: ChartXYPoint[]): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (n === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

  const dxs: number[] = [];
  const dys: number[] = [];
  const slopes: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dy = pts[i + 1].y - pts[i].y;
    dxs.push(dx);
    dys.push(dy);
    slopes.push(dx !== 0 ? dy / dx : 0);
  }

  const tangents: number[] = [slopes[0]];
  for (let i = 1; i < n - 1; i++) {
    const m0 = slopes[i - 1];
    const m1 = slopes[i];
    if (m0 * m1 <= 0) {
      tangents.push(0);
    } else {
      const dx0 = dxs[i - 1];
      const dx1 = dxs[i];
      const common = dx0 + dx1;
      tangents.push((3 * common) / ((common + dx1) / m0 + (common + dx0) / m1));
    }
  }
  tangents.push(slopes[n - 2]);

  let path = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const thirdDx = dxs[i] / 3;
    const c1x = p0.x + thirdDx;
    const c1y = p0.y + tangents[i] * thirdDx;
    const c2x = p1.x - thirdDx;
    const c2y = p1.y - tangents[i + 1] * thirdDx;
    path += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  return path;
}
