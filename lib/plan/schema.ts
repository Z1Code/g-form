export type OpeningType = "door" | "window";
export type WallType = "exterior" | "interior";

export interface PlanPoint {
  x: number;
  z: number;
}

export interface PlanLevel {
  id: string;
  name: string;
  elevation: number;
}

export interface PlanWall {
  id: string;
  levelId: string;
  type: WallType;
  start: PlanPoint;
  end: PlanPoint;
  thickness: number;
  height: number;
}

export interface PlanOpening {
  id: string;
  levelId: string;
  wallId: string;
  type: OpeningType;
  centerOffset: number;
  width: number;
  height: number;
  sillHeight: number;
}

export interface PlanSchema {
  id: string;
  name: string;
  source: string;
  levels: PlanLevel[];
  walls: PlanWall[];
  openings: PlanOpening[];
}

export interface PlanBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  width: number;
  depth: number;
}

export interface PlanValidationIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  subjectId?: string;
}

export interface PlanValidationReport {
  issues: PlanValidationIssue[];
  isValid: boolean;
}

export interface WallDirection {
  length: number;
  ux: number;
  uz: number;
  nx: number;
  nz: number;
}

function dist(a: PlanPoint, b: PlanPoint): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  return Math.hypot(dx, dz);
}

export function wallLength(wall: PlanWall): number {
  return dist(wall.start, wall.end);
}

export function wallDirection(wall: PlanWall): WallDirection {
  const dx = wall.end.x - wall.start.x;
  const dz = wall.end.z - wall.start.z;
  const length = Math.hypot(dx, dz) || 1e-6;
  const ux = dx / length;
  const uz = dz / length;
  // Left-hand normal for wall local frame.
  const nx = -uz;
  const nz = ux;

  return { length, ux, uz, nx, nz };
}

export function getPlanBounds(plan: PlanSchema): PlanBounds {
  const points: PlanPoint[] = [];
  for (const wall of plan.walls) {
    points.push(wall.start, wall.end);
  }

  if (points.length === 0) {
    return {
      minX: 0,
      maxX: 0,
      minZ: 0,
      maxZ: 0,
      width: 0,
      depth: 0,
    };
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    width: maxX - minX,
    depth: maxZ - minZ,
  };
}

export function centerPlan(plan: PlanSchema): PlanSchema {
  const b = getPlanBounds(plan);
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;

  return {
    ...plan,
    walls: plan.walls.map((wall) => ({
      ...wall,
      start: { x: wall.start.x - cx, z: wall.start.z - cz },
      end: { x: wall.end.x - cx, z: wall.end.z - cz },
    })),
  };
}

function overlap1D(aMin: number, aMax: number, bMin: number, bMax: number): boolean {
  return Math.max(aMin, bMin) < Math.min(aMax, bMax);
}

export function validatePlan(plan: PlanSchema): PlanValidationReport {
  const issues: PlanValidationIssue[] = [];
  const levelMap = new Map(plan.levels.map((level) => [level.id, level]));
  const wallMap = new Map(plan.walls.map((wall) => [wall.id, wall]));

  for (const wall of plan.walls) {
    if (!levelMap.has(wall.levelId)) {
      issues.push({
        severity: "error",
        code: "WALL_LEVEL_MISSING",
        message: `Wall "${wall.id}" points to missing level "${wall.levelId}".`,
        subjectId: wall.id,
      });
      continue;
    }

    const len = wallLength(wall);
    if (len < 0.45) {
      issues.push({
        severity: "error",
        code: "WALL_TOO_SHORT",
        message: `Wall "${wall.id}" is too short (${len.toFixed(2)} m).`,
        subjectId: wall.id,
      });
    }

    if (wall.thickness < 0.08 || wall.thickness > 0.6) {
      issues.push({
        severity: "warning",
        code: "WALL_THICKNESS_OUTLIER",
        message: `Wall "${wall.id}" has unusual thickness (${wall.thickness.toFixed(2)} m).`,
        subjectId: wall.id,
      });
    }

    if (wall.height < 2.2 || wall.height > 4.5) {
      issues.push({
        severity: "warning",
        code: "WALL_HEIGHT_OUTLIER",
        message: `Wall "${wall.id}" has unusual height (${wall.height.toFixed(2)} m).`,
        subjectId: wall.id,
      });
    }
  }

  const byWall = new Map<string, PlanOpening[]>();

  for (const opening of plan.openings) {
    const wall = wallMap.get(opening.wallId);
    if (!wall) {
      issues.push({
        severity: "error",
        code: "OPENING_WALL_MISSING",
        message: `Opening "${opening.id}" references missing wall "${opening.wallId}".`,
        subjectId: opening.id,
      });
      continue;
    }

    if (!levelMap.has(opening.levelId)) {
      issues.push({
        severity: "error",
        code: "OPENING_LEVEL_MISSING",
        message: `Opening "${opening.id}" points to missing level "${opening.levelId}".`,
        subjectId: opening.id,
      });
    }

    if (opening.levelId !== wall.levelId) {
      issues.push({
        severity: "warning",
        code: "OPENING_LEVEL_MISMATCH",
        message: `Opening "${opening.id}" level does not match host wall "${wall.id}".`,
        subjectId: opening.id,
      });
    }

    if (opening.width <= 0 || opening.height <= 0) {
      issues.push({
        severity: "error",
        code: "OPENING_INVALID_SIZE",
        message: `Opening "${opening.id}" has non-positive width/height.`,
        subjectId: opening.id,
      });
      continue;
    }

    const wallLen = wallLength(wall);
    const half = opening.width * 0.5;
    const minOffset = half + 0.05;
    const maxOffset = wallLen - half - 0.05;
    if (opening.centerOffset < minOffset || opening.centerOffset > maxOffset) {
      issues.push({
        severity: "error",
        code: "OPENING_OUTSIDE_WALL",
        message: `Opening "${opening.id}" is outside host wall span.`,
        subjectId: opening.id,
      });
    }

    if (opening.type === "door" && opening.sillHeight !== 0) {
      issues.push({
        severity: "error",
        code: "DOOR_NONZERO_SILL",
        message: `Door "${opening.id}" must have sillHeight = 0.`,
        subjectId: opening.id,
      });
    }

    if (opening.type === "window" && opening.sillHeight < 0.45) {
      issues.push({
        severity: "warning",
        code: "WINDOW_LOW_SILL",
        message: `Window "${opening.id}" sill is very low (${opening.sillHeight.toFixed(2)} m).`,
        subjectId: opening.id,
      });
    }

    const top = opening.sillHeight + opening.height;
    if (top > wall.height - 0.04) {
      issues.push({
        severity: "error",
        code: "OPENING_EXCEEDS_WALL_HEIGHT",
        message: `Opening "${opening.id}" exceeds wall "${wall.id}" height.`,
        subjectId: opening.id,
      });
    }

    const list = byWall.get(opening.wallId) ?? [];
    list.push(opening);
    byWall.set(opening.wallId, list);
  }

  for (const [wallId, openings] of byWall) {
    for (let i = 0; i < openings.length; i++) {
      const a = openings[i];
      const aX0 = a.centerOffset - a.width * 0.5;
      const aX1 = a.centerOffset + a.width * 0.5;
      const aY0 = a.sillHeight;
      const aY1 = a.sillHeight + a.height;

      for (let j = i + 1; j < openings.length; j++) {
        const b = openings[j];
        const bX0 = b.centerOffset - b.width * 0.5;
        const bX1 = b.centerOffset + b.width * 0.5;
        const bY0 = b.sillHeight;
        const bY1 = b.sillHeight + b.height;

        if (overlap1D(aX0, aX1, bX0, bX1) && overlap1D(aY0, aY1, bY0, bY1)) {
          issues.push({
            severity: "error",
            code: "OPENINGS_OVERLAP",
            message: `Openings "${a.id}" and "${b.id}" overlap on wall "${wallId}".`,
            subjectId: `${a.id},${b.id}`,
          });
        }
      }
    }
  }

  return {
    issues,
    isValid: issues.every((issue) => issue.severity !== "error"),
  };
}

export function formatMeters(value: number): string {
  const fixed = value.toFixed(2).replace(/\.00$/, "");
  return `${fixed} m`;
}
