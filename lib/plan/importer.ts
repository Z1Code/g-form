import {
  centerPlan,
  validatePlan,
  type OpeningType,
  type PlanSchema,
  type PlanValidationReport,
  type WallType,
} from "./schema";

type Orientation = "h" | "v";

interface SegmentCandidate {
  orientation: Orientation;
  start: number;
  end: number;
  cross: number;
  thicknessPx: number;
}

interface OpeningCandidate {
  wallId: string;
  start: number;
  end: number;
  type: OpeningType;
}

export interface ImportPreviewWall {
  id: string;
  orientation: Orientation;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type: WallType;
}

export interface ImportPreviewOpening {
  id: string;
  wallId: string;
  type: OpeningType;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface RasterImportResult {
  plan: PlanSchema;
  report: PlanValidationReport;
  preview: {
    width: number;
    height: number;
    walls: ImportPreviewWall[];
    openings: ImportPreviewOpening[];
  };
}

export interface RasterImportOptions {
  imageData: ImageData;
  metersPerPixel: number;
  source: string;
  minWallMeters?: number;
  wallHeightMeters?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function percentile(values: Float32Array, p: number): number {
  const arr = Array.from(values).sort((a, b) => a - b);
  if (arr.length === 0) return 0;
  const index = clamp(Math.floor((arr.length - 1) * p), 0, arr.length - 1);
  return arr[index];
}

function toGrayscale(imageData: ImageData): Uint8Array {
  const { data, width, height } = imageData;
  const out = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    out[p] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return out;
}

function otsuThreshold(gray: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;

  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];

  let sumB = 0;
  let wB = 0;
  let wF = 0;
  let maxVariance = 0;
  let threshold = 127;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;

    wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const variance = wB * wF * (mB - mF) * (mB - mF);

    if (variance > maxVariance) {
      maxVariance = variance;
      threshold = t;
    }
  }

  return threshold;
}

function binarize(gray: Uint8Array, threshold: number): Uint8Array {
  const out = new Uint8Array(gray.length);
  const cut = Math.round(threshold * 0.95);
  for (let i = 0; i < gray.length; i++) out[i] = gray[i] < cut ? 1 : 0;
  return out;
}

function dilate(binary: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(binary.length);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let v = 0;
      for (let ky = -1; ky <= 1 && !v; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          if (binary[(y + ky) * width + (x + kx)]) {
            v = 1;
            break;
          }
        }
      }
      out[y * width + x] = v;
    }
  }
  return out;
}

function erode(binary: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(binary.length);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let v = 1;
      for (let ky = -1; ky <= 1 && v; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          if (!binary[(y + ky) * width + (x + kx)]) {
            v = 0;
            break;
          }
        }
      }
      out[y * width + x] = v;
    }
  }
  return out;
}

function closing(binary: Uint8Array, width: number, height: number): Uint8Array {
  return erode(dilate(binary, width, height), width, height);
}

function detectHorizontalSegments(binary: Uint8Array, width: number, height: number): SegmentCandidate[] {
  const rowScores = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    let dark = 0;
    const row = y * width;
    for (let x = 0; x < width; x++) dark += binary[row + x];
    rowScores[y] = dark / width;
  }

  const scoreThreshold = Math.max(0.025, percentile(rowScores, 0.82) * 0.55);
  const minBandHeight = 2;
  const minRun = Math.max(12, Math.floor(width * 0.035));
  const out: SegmentCandidate[] = [];

  let y = 0;
  while (y < height) {
    if (rowScores[y] < scoreThreshold) {
      y++;
      continue;
    }
    const yStart = y;
    while (y < height && rowScores[y] >= scoreThreshold) y++;
    const yEnd = y - 1;
    const bandHeight = yEnd - yStart + 1;
    if (bandHeight < minBandHeight) continue;

    const colCount = new Uint16Array(width);
    for (let yy = yStart; yy <= yEnd; yy++) {
      const row = yy * width;
      for (let x = 0; x < width; x++) colCount[x] += binary[row + x];
    }

    const colThreshold = Math.max(1, Math.floor(bandHeight * 0.35));
    let x = 0;
    while (x < width) {
      if (colCount[x] < colThreshold) {
        x++;
        continue;
      }
      const xStart = x;
      while (x < width && colCount[x] >= colThreshold) x++;
      const xEnd = x - 1;
      if (xEnd - xStart + 1 < minRun) continue;

      out.push({
        orientation: "h",
        start: xStart,
        end: xEnd,
        cross: (yStart + yEnd) * 0.5,
        thicknessPx: bandHeight,
      });
    }
  }

  return out;
}

function detectVerticalSegments(binary: Uint8Array, width: number, height: number): SegmentCandidate[] {
  const colScores = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    let dark = 0;
    for (let y = 0; y < height; y++) dark += binary[y * width + x];
    colScores[x] = dark / height;
  }

  const scoreThreshold = Math.max(0.025, percentile(colScores, 0.82) * 0.55);
  const minBandWidth = 2;
  const minRun = Math.max(12, Math.floor(height * 0.035));
  const out: SegmentCandidate[] = [];

  let x = 0;
  while (x < width) {
    if (colScores[x] < scoreThreshold) {
      x++;
      continue;
    }
    const xStart = x;
    while (x < width && colScores[x] >= scoreThreshold) x++;
    const xEnd = x - 1;
    const bandWidth = xEnd - xStart + 1;
    if (bandWidth < minBandWidth) continue;

    const rowCount = new Uint16Array(height);
    for (let xx = xStart; xx <= xEnd; xx++) {
      for (let y = 0; y < height; y++) rowCount[y] += binary[y * width + xx];
    }

    const rowThreshold = Math.max(1, Math.floor(bandWidth * 0.35));
    let y = 0;
    while (y < height) {
      if (rowCount[y] < rowThreshold) {
        y++;
        continue;
      }
      const yStart = y;
      while (y < height && rowCount[y] >= rowThreshold) y++;
      const yEnd = y - 1;
      if (yEnd - yStart + 1 < minRun) continue;

      out.push({
        orientation: "v",
        start: yStart,
        end: yEnd,
        cross: (xStart + xEnd) * 0.5,
        thicknessPx: bandWidth,
      });
    }
  }

  return out;
}

function mergeSegments(
  input: SegmentCandidate[],
  crossTol = 4,
  gapTol = 20,
  minLenPx = 26
): SegmentCandidate[] {
  const sorted = [...input].sort((a, b) => {
    if (a.orientation !== b.orientation) return a.orientation === "h" ? -1 : 1;
    if (a.cross !== b.cross) return a.cross - b.cross;
    return a.start - b.start;
  });
  const merged: Array<SegmentCandidate & { count: number }> = [];

  for (const seg of sorted) {
    const last = merged[merged.length - 1];
    if (
      last &&
      last.orientation === seg.orientation &&
      Math.abs(last.cross - seg.cross) <= crossTol &&
      seg.start <= last.end + gapTol
    ) {
      last.end = Math.max(last.end, seg.end);
      last.cross = (last.cross * last.count + seg.cross) / (last.count + 1);
      last.thicknessPx = (last.thicknessPx * last.count + seg.thicknessPx) / (last.count + 1);
      last.count += 1;
    } else {
      merged.push({ ...seg, count: 1 });
    }
  }

  return merged
    .map((seg) => ({
      orientation: seg.orientation,
      start: seg.start,
      end: seg.end,
      cross: seg.cross,
      thicknessPx: seg.thicknessPx,
    }))
    .filter((seg) => seg.end - seg.start + 1 >= minLenPx);
}

function dedupeParallel(segments: SegmentCandidate[]): SegmentCandidate[] {
  const out: SegmentCandidate[] = [];
  const sorted = [...segments].sort((a, b) => {
    if (a.orientation !== b.orientation) return a.orientation === "h" ? -1 : 1;
    if (a.cross !== b.cross) return a.cross - b.cross;
    return a.start - b.start;
  });

  for (const seg of sorted) {
    let duplicate = false;
    for (const existing of out) {
      if (existing.orientation !== seg.orientation) continue;
      if (Math.abs(existing.cross - seg.cross) > 3) continue;
      const overlap = Math.max(
        0,
        Math.min(existing.end, seg.end) - Math.max(existing.start, seg.start)
      );
      const minLen = Math.min(existing.end - existing.start, seg.end - seg.start);
      if (overlap > minLen * 0.78) {
        duplicate = true;
        if (seg.end - seg.start > existing.end - existing.start) {
          existing.start = Math.min(existing.start, seg.start);
          existing.end = Math.max(existing.end, seg.end);
          existing.cross = (existing.cross + seg.cross) * 0.5;
          existing.thicknessPx = Math.max(existing.thicknessPx, seg.thicknessPx);
        }
        break;
      }
    }
    if (!duplicate) out.push(seg);
  }

  return out;
}

function inferWallType(seg: SegmentCandidate, width: number, height: number): WallType {
  const marginX = width * 0.06;
  const marginY = height * 0.06;
  if (seg.orientation === "h") {
    if (seg.cross <= marginY || seg.cross >= height - marginY) return "exterior";
  } else {
    if (seg.cross <= marginX || seg.cross >= width - marginX) return "exterior";
  }
  return "interior";
}

function sampleGapRatio(
  binary: Uint8Array,
  width: number,
  height: number,
  orientation: Orientation,
  along: number,
  cross: number,
  thicknessPx: number
): number {
  const t = Math.max(2, Math.floor(thicknessPx * 0.65));
  let dark = 0;
  let total = 0;

  if (orientation === "h") {
    const x = clamp(Math.round(along), 0, width - 1);
    for (let yy = Math.round(cross - t); yy <= Math.round(cross + t); yy++) {
      if (yy < 0 || yy >= height) continue;
      dark += binary[yy * width + x];
      total++;
    }
  } else {
    const y = clamp(Math.round(along), 0, height - 1);
    for (let xx = Math.round(cross - t); xx <= Math.round(cross + t); xx++) {
      if (xx < 0 || xx >= width) continue;
      dark += binary[y * width + xx];
      total++;
    }
  }

  if (total === 0) return 1;
  return dark / total;
}

function detectOpeningCandidates(
  walls: Array<{
    id: string;
    type: WallType;
    segment: SegmentCandidate;
  }>,
  binary: Uint8Array,
  width: number,
  height: number,
  metersPerPixel: number
): Record<string, OpeningCandidate[]> {
  const byWall: Record<string, OpeningCandidate[]> = {};

  for (const wall of walls) {
    const seg = wall.segment;
    const minOpeningPx = Math.max(4, Math.floor(0.55 / metersPerPixel));
    const maxOpeningPx = Math.max(minOpeningPx + 1, Math.floor(3.6 / metersPerPixel));
    const skipEdgePx = Math.max(3, Math.floor(0.24 / metersPerPixel));
    const threshold = wall.type === "exterior" ? 0.3 : 0.28;

    const gaps: Array<{ start: number; end: number }> = [];
    let currentStart = -1;

    for (let t = Math.round(seg.start + skipEdgePx); t <= Math.round(seg.end - skipEdgePx); t++) {
      const ratio = sampleGapRatio(binary, width, height, seg.orientation, t, seg.cross, seg.thicknessPx);
      const isGap = ratio < threshold;
      if (isGap && currentStart < 0) currentStart = t;
      if (!isGap && currentStart >= 0) {
        gaps.push({ start: currentStart, end: t - 1 });
        currentStart = -1;
      }
    }
    if (currentStart >= 0) gaps.push({ start: currentStart, end: Math.round(seg.end - skipEdgePx) });

    const candidates: OpeningCandidate[] = [];
    for (const gap of gaps) {
      const gapLenPx = gap.end - gap.start + 1;
      if (gapLenPx < minOpeningPx || gapLenPx > maxOpeningPx) continue;

      const widthM = gapLenPx * metersPerPixel;
      const type: OpeningType = widthM >= 0.75 && widthM <= 1.5 ? "door" : "window";
      candidates.push({
        wallId: wall.id,
        start: gap.start,
        end: gap.end,
        type,
      });
    }

    byWall[wall.id] = candidates;
  }

  return byWall;
}

function autoFixPlan(plan: PlanSchema): PlanSchema {
  let current = plan;
  for (let pass = 0; pass < 6; pass++) {
    const report = validatePlan(current);
    const errors = report.issues.filter((issue) => issue.severity === "error");
    if (errors.length === 0) return current;

    const removeOpenings = new Set<string>();
    const removeWalls = new Set<string>();

    for (const issue of errors) {
      if (issue.code === "WALL_TOO_SHORT" && issue.subjectId) {
        removeWalls.add(issue.subjectId);
      }

      if (
        issue.code === "OPENING_WALL_MISSING" ||
        issue.code === "OPENING_OUTSIDE_WALL" ||
        issue.code === "DOOR_NONZERO_SILL" ||
        issue.code === "OPENING_EXCEEDS_WALL_HEIGHT" ||
        issue.code === "OPENING_INVALID_SIZE" ||
        issue.code === "OPENING_LEVEL_MISSING"
      ) {
        if (issue.subjectId) removeOpenings.add(issue.subjectId.split(",")[0]);
      }

      if (issue.code === "OPENINGS_OVERLAP" && issue.subjectId) {
        const ids = issue.subjectId.split(",");
        if (ids.length === 2) {
          const [aId, bId] = ids;
          const a = current.openings.find((opening) => opening.id === aId);
          const b = current.openings.find((opening) => opening.id === bId);
          if (a && b) {
            if (a.type !== b.type) {
              removeOpenings.add(a.type === "window" ? a.id : b.id);
            } else {
              removeOpenings.add(a.width <= b.width ? a.id : b.id);
            }
          }
        }
      }
    }

    if (removeWalls.size > 0) {
      current = {
        ...current,
        walls: current.walls.filter((wall) => !removeWalls.has(wall.id)),
        openings: current.openings.filter((opening) => !removeWalls.has(opening.wallId)),
      };
    }

    if (removeOpenings.size > 0) {
      current = {
        ...current,
        openings: current.openings.filter((opening) => !removeOpenings.has(opening.id)),
      };
      continue;
    }

    // Prevent infinite loop if no targeted fix matched.
    break;
  }
  return current;
}

export function importPlanFromRaster(options: RasterImportOptions): RasterImportResult {
  const {
    imageData,
    metersPerPixel,
    source,
    minWallMeters = 1.1,
    wallHeightMeters = 3,
  } = options;
  const { width, height } = imageData;
  const gray = toGrayscale(imageData);
  const threshold = otsuThreshold(gray);
  const binary = closing(binarize(gray, threshold), width, height);

  const hSeg = detectHorizontalSegments(binary, width, height);
  const vSeg = detectVerticalSegments(binary, width, height);
  let segments = dedupeParallel(mergeSegments([...hSeg, ...vSeg]));
  segments = segments.filter((seg) => (seg.end - seg.start + 1) * metersPerPixel >= minWallMeters);
  segments = segments.slice(0, 180);

  const wallsDetected: Array<{
    id: string;
    type: WallType;
    segment: SegmentCandidate;
  }> = [];

  let wallCounter = 1;
  for (const seg of segments) {
    const type = inferWallType(seg, width, height);
    wallsDetected.push({
      id: `imp-wall-${wallCounter++}`,
      type,
      segment: seg,
    });
  }

  const openingCandidatesByWall = detectOpeningCandidates(
    wallsDetected,
    binary,
    width,
    height,
    metersPerPixel
  );

  const pxToPlan = (x: number, y: number) => ({
    x: round2((x - width * 0.5) * metersPerPixel),
    z: round2(-(y - height * 0.5) * metersPerPixel),
  });

  const walls = wallsDetected.map((wall) => {
    const seg = wall.segment;
    const startPx = seg.orientation === "h" ? { x: seg.start, y: seg.cross } : { x: seg.cross, y: seg.start };
    const endPx = seg.orientation === "h" ? { x: seg.end, y: seg.cross } : { x: seg.cross, y: seg.end };
    const thickness = clamp(seg.thicknessPx * metersPerPixel * 1.05, 0.12, wall.type === "exterior" ? 0.38 : 0.28);
    const exteriorBoost = wall.type === "exterior" ? 0.03 : 0;

    return {
      id: wall.id,
      levelId: "ground",
      type: wall.type,
      start: pxToPlan(startPx.x, startPx.y),
      end: pxToPlan(endPx.x, endPx.y),
      thickness: round2(thickness + exteriorBoost),
      height: wallHeightMeters,
    };
  });

  const openings: PlanSchema["openings"] = [];
  let openingCounter = 1;
  for (const wall of wallsDetected) {
    const seg = wall.segment;
    const candidates = openingCandidatesByWall[wall.id] ?? [];
    for (const c of candidates) {
      const centerPx = (c.start + c.end) * 0.5;
      const widthM = round2((c.end - c.start + 1) * metersPerPixel);
      const offsetM = round2((centerPx - seg.start) * metersPerPixel);
      openings.push({
        id: `imp-open-${openingCounter++}`,
        levelId: "ground",
        wallId: wall.id,
        type: c.type,
        centerOffset: offsetM,
        width: widthM,
        height: c.type === "door" ? 2.2 : 1.35,
        sillHeight: c.type === "door" ? 0 : 0.9,
      });
    }
  }

  let plan: PlanSchema = {
    id: `imported-${Date.now()}`,
    name: "Plano importado",
    source,
    levels: [{ id: "ground", name: "Planta Baja", elevation: 0 }],
    walls,
    openings,
  };

  plan = centerPlan(autoFixPlan(plan));
  const report = validatePlan(plan);

  const wallsById = new Map(wallsDetected.map((wall) => [wall.id, wall.segment]));
  const previewWalls: ImportPreviewWall[] = wallsDetected.map((wall) => {
    const seg = wall.segment;
    return {
      id: wall.id,
      orientation: seg.orientation,
      x1: seg.orientation === "h" ? seg.start : seg.cross,
      y1: seg.orientation === "h" ? seg.cross : seg.start,
      x2: seg.orientation === "h" ? seg.end : seg.cross,
      y2: seg.orientation === "h" ? seg.cross : seg.end,
      type: wall.type,
    };
  });

  const previewOpenings: ImportPreviewOpening[] = [];
  for (const opening of plan.openings) {
    const host = wallsById.get(opening.wallId);
    if (!host) continue;
    const halfPx = (opening.width / metersPerPixel) * 0.5;
    const centerPx = opening.centerOffset / metersPerPixel + host.start;
    if (host.orientation === "h") {
      previewOpenings.push({
        id: opening.id,
        wallId: opening.wallId,
        type: opening.type,
        x1: centerPx - halfPx,
        y1: host.cross,
        x2: centerPx + halfPx,
        y2: host.cross,
      });
    } else {
      previewOpenings.push({
        id: opening.id,
        wallId: opening.wallId,
        type: opening.type,
        x1: host.cross,
        y1: centerPx - halfPx,
        x2: host.cross,
        y2: centerPx + halfPx,
      });
    }
  }

  return {
    plan,
    report,
    preview: {
      width,
      height,
      walls: previewWalls,
      openings: previewOpenings,
    },
  };
}
