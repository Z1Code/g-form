"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import * as THREE from "three";
import {
  formatMeters,
  getPlanBounds,
  type PlanLevel,
  type PlanOpening,
  type PlanSchema,
  type PlanWall,
  validatePlan,
  wallDirection,
  wallLength,
} from "@/lib/plan/schema";

interface BuildingProps {
  progress: number;
  plan: PlanSchema;
}

interface WallRenderItem {
  id: string;
  wall: PlanWall;
  level: PlanLevel;
  length: number;
  yaw: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  dir: ReturnType<typeof wallDirection>;
  wallGeo: THREE.BufferGeometry;
  edgesGeo: THREE.EdgesGeometry;
}

interface OpeningRenderItem {
  id: string;
  type: "door" | "window";
  wallType: PlanWall["type"];
  width: number;
  height: number;
  sillHeight: number;
  wallThickness: number;
  outSign: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface FacadeOpeningData {
  id: string;
  type: "door" | "window";
  width: number;
  height: number;
  sillHeight: number;
  localX: number;
}

interface FacadeFrontData {
  levelId: string;
  wallId: string;
  length: number;
  thickness: number;
  yaw: number;
  centerX: number;
  centerZ: number;
  yBase: number;
  height: number;
  yTop: number;
  outSign: number;
  openings: FacadeOpeningData[];
}

type V3 = [number, number, number];

interface RoofData {
  id: string;
  centerX: number;
  centerZ: number;
  alongX: boolean;
  ridgeLength: number;
  run: number;
  rise: number;
  angle: number;
  slopeLength: number;
  roofThickness: number;
  wallTopY: number;
}

interface RoofBuildOptions {
  id: string;
  alongX: boolean;
  overhang?: number;
  riseScale?: number;
  minRise?: number;
  maxRise?: number;
  roofThickness?: number;
  yOffset?: number;
}

interface RoofRenderData extends RoofData {
  gableGeometry: THREE.ShapeGeometry;
}

interface RoofSlabData {
  levelId: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  y: number;
}

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeRoughPoints(
  from: V3,
  to: V3,
  seed: number,
  roughness = 1,
  passes = 2
): THREE.Vector3[][] {
  const rng = seededRandom(seed);
  const strokes: THREE.Vector3[][] = [];
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz);
  const jScale = roughness * Math.min(len * 0.08, 0.13);
  const bowScale = roughness * len * 0.05;

  for (let pass = 0; pass < passes; pass++) {
    const ep = 0.012 * roughness;
    const f: V3 = [
      from[0] + (rng() - 0.5) * ep,
      from[1] + (rng() - 0.5) * ep,
      from[2] + (rng() - 0.5) * ep,
    ];
    const t: V3 = [
      to[0] + (rng() - 0.5) * ep,
      to[1] + (rng() - 0.5) * ep,
      to[2] + (rng() - 0.5) * ep,
    ];

    const bow1 = (rng() - 0.5) * bowScale;
    const bow2 = (rng() - 0.5) * bowScale;
    const perpX = -dz / (len || 1);
    const perpZ = dx / (len || 1);

    const cp1: V3 = [
      f[0] + dx * 0.36 + perpX * bow1,
      f[1] + dy * 0.36,
      f[2] + dz * 0.36 + perpZ * bow1,
    ];
    const cp2: V3 = [
      f[0] + dx * 0.64 + perpX * bow2,
      f[1] + dy * 0.64,
      f[2] + dz * 0.64 + perpZ * bow2,
    ];

    const stroke: THREE.Vector3[] = [];
    const segs = 12 + pass * 5;
    for (let i = 0; i <= segs; i++) {
      const st = i / segs;
      const u = 1 - st;
      const x =
        u * u * u * f[0] +
        3 * u * u * st * cp1[0] +
        3 * u * st * st * cp2[0] +
        st * st * st * t[0];
      const y =
        u * u * u * f[1] +
        3 * u * u * st * cp1[1] +
        3 * u * st * st * cp2[1] +
        st * st * st * t[1];
      const z =
        u * u * u * f[2] +
        3 * u * u * st * cp1[2] +
        3 * u * st * st * cp2[2] +
        st * st * st * t[2];
      const j = i === 0 || i === segs ? 0 : jScale * (0.35 + pass * 0.32);
      stroke.push(
        new THREE.Vector3(
          x + (rng() - 0.5) * j,
          y + (rng() - 0.5) * j * 0.08,
          z + (rng() - 0.5) * j
        )
      );
    }
    strokes.push(stroke);
  }
  return strokes;
}

function roughPointsToSegments(strokes: THREE.Vector3[][]): THREE.BufferGeometry {
  const arr: number[] = [];
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.length - 1; i++) {
      arr.push(stroke[i].x, stroke[i].y, stroke[i].z);
      arr.push(stroke[i + 1].x, stroke[i + 1].y, stroke[i + 1].z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
  return geo;
}

function SketchLine({
  from,
  to,
  seed,
  color,
  opacity,
  roughness = 1,
  passes = 2,
  overshoot = 0,
}: {
  from: V3;
  to: V3;
  seed: number;
  color: string;
  opacity: number;
  roughness?: number;
  passes?: number;
  overshoot?: number;
}) {
  const geometry = useMemo(() => {
    let f = from;
    let t = to;
    if (overshoot > 0) {
      const dx = to[0] - from[0];
      const dy = to[1] - from[1];
      const dz = to[2] - from[2];
      const len = Math.hypot(dx, dy, dz) || 1;
      const nx = dx / len;
      const ny = dy / len;
      const nz = dz / len;
      f = [from[0] - nx * overshoot, from[1] - ny * overshoot, from[2] - nz * overshoot];
      t = [to[0] + nx * overshoot, to[1] + ny * overshoot, to[2] + nz * overshoot];
    }
    return roughPointsToSegments(makeRoughPoints(f, t, seed, roughness, passes));
  }, [from, overshoot, passes, roughness, seed, to]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineSegments>
  );
}

function SketchTick({
  at,
  angle,
  size,
  seed,
  color,
  opacity,
}: {
  at: V3;
  angle: number;
  size: number;
  seed: number;
  color: string;
  opacity: number;
}) {
  const geometry = useMemo(() => {
    const rng = seededRandom(seed);
    const pts: number[] = [];
    const h = size * 0.5;
    for (let pass = 0; pass < 2; pass++) {
      const jx = (rng() - 0.5) * 0.02;
      const jz = (rng() - 0.5) * 0.02;
      const dx = Math.cos(angle) * h;
      const dz = Math.sin(angle) * h;
      pts.push(at[0] - dx + jx, at[1], at[2] - dz + jz);
      pts.push(at[0] + dx + jx * 0.5, at[1], at[2] + dz + jz * 0.5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [angle, at, seed, size]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineSegments>
  );
}

function makePaperTexture(seed = 1001): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const rng = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#FAFAF7";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 45000; i++) {
    const x = rng() * canvas.width;
    const y = rng() * canvas.height;
    const alpha = 0.012 + rng() * 0.042;
    const gray = 235 + Math.floor(rng() * 16);
    ctx.fillStyle = `rgba(${gray},${gray - 1},${gray - 2},${alpha})`;
    ctx.fillRect(x, y, 1.4, 1.4);
  }

  // Slightly dirty border to avoid a digitally perfect sheet.
  const edgeFade = ctx.createRadialGradient(
    canvas.width * 0.5,
    canvas.height * 0.5,
    canvas.width * 0.28,
    canvas.width * 0.5,
    canvas.height * 0.5,
    canvas.width * 0.86
  );
  edgeFade.addColorStop(0, "rgba(0,0,0,0)");
  edgeFade.addColorStop(1, "rgba(96,84,70,0.08)");
  ctx.fillStyle = edgeFade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft photocopy-like smudges.
  for (let i = 0; i < 18; i++) {
    const x = rng() * canvas.width;
    const y = rng() * canvas.height;
    const r = 55 + rng() * 140;
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, "rgba(120,108,90,0.05)");
    g.addColorStop(1, "rgba(120,108,90,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eraser/scratch strokes.
  ctx.strokeStyle = "rgba(95,84,70,0.08)";
  ctx.lineCap = "round";
  for (let i = 0; i < 45; i++) {
    ctx.lineWidth = 0.6 + rng() * 1.5;
    ctx.beginPath();
    const x0 = rng() * canvas.width;
    const y0 = rng() * canvas.height;
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(
      x0 + (rng() - 0.5) * 120,
      y0 + (rng() - 0.5) * 80,
      x0 + (rng() - 0.5) * 180,
      y0 + (rng() - 0.5) * 110,
      x0 + (rng() - 0.5) * 230,
      y0 + (rng() - 0.5) * 100
    );
    ctx.stroke();
  }

  // Light fold marks from handling.
  ctx.strokeStyle = "rgba(118,106,92,0.10)";
  for (let i = 0; i < 3; i++) {
    const x = canvas.width * (0.2 + rng() * 0.6);
    ctx.lineWidth = 1 + rng() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x - 12, 0);
    ctx.bezierCurveTo(x - 4, canvas.height * 0.32, x + 4, canvas.height * 0.68, x + 10, canvas.height);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function getLevelBounds(plan: PlanSchema): Map<string, ReturnType<typeof getPlanBounds>> {
  const map = new Map<string, ReturnType<typeof getPlanBounds>>();
  for (const level of plan.levels) {
    const walls = plan.walls.filter((wall) => wall.levelId === level.id);
    if (walls.length === 0) continue;
    map.set(level.id, getPlanBounds({ ...plan, walls }));
  }
  return map;
}

function buildWallGeometryWithOpenings(
  length: number,
  height: number,
  thickness: number,
  openings: PlanOpening[]
): THREE.BufferGeometry {
  if (openings.length === 0) {
    return new THREE.BoxGeometry(length, height, thickness);
  }

  const halfLen = length * 0.5;
  const halfH = height * 0.5;
  const edgeInset = 0.012;
  const baseInset = 0.006;

  const shape = new THREE.Shape();
  shape.moveTo(-halfLen, -halfH);
  shape.lineTo(halfLen, -halfH);
  shape.lineTo(halfLen, halfH);
  shape.lineTo(-halfLen, halfH);
  shape.lineTo(-halfLen, -halfH);

  for (const opening of openings) {
    const cx = opening.centerOffset - halfLen;
    const halfW = opening.width * 0.5;
    const x0 = Math.max(-halfLen + edgeInset, cx - halfW);
    const x1 = Math.min(halfLen - edgeInset, cx + halfW);

    // Keep a tiny base inset so holes touching slab don't break triangulation.
    const y0 = Math.max(-halfH + baseInset, -halfH + opening.sillHeight);
    const y1 = Math.min(halfH - edgeInset, y0 + opening.height);

    if (x1 - x0 < 0.06 || y1 - y0 < 0.08) continue;

    const hole = new THREE.Path();
    hole.moveTo(x0, y0);
    hole.lineTo(x0, y1);
    hole.lineTo(x1, y1);
    hole.lineTo(x1, y0);
    hole.lineTo(x0, y0);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    steps: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function uniqueSorted(values: number[], precision = 1000): number[] {
  const unique = new Map<number, number>();
  for (const value of values) {
    const key = Math.round(value * precision);
    if (!unique.has(key)) unique.set(key, value);
  }
  return [...unique.values()].sort((a, b) => a - b);
}

function buildRoofVolume(
  bounds: ReturnType<typeof getPlanBounds>,
  wallTopY: number,
  options: RoofBuildOptions
): RoofData | null {
  if (bounds.width <= 0 || bounds.depth <= 0) return null;
  const overhang = options.overhang ?? 0.38;
  const span = options.alongX ? bounds.depth : bounds.width;
  const run = span * 0.5 + overhang;
  const rise = Math.min(
    options.maxRise ?? 2.05,
    Math.max(options.minRise ?? 0.9, span * (options.riseScale ?? 0.34))
  );
  const angle = Math.atan2(rise, run);
  const slopeLength = Math.hypot(run, rise);
  const ridgeLength = (options.alongX ? bounds.width : bounds.depth) + overhang * 2;

  return {
    id: options.id,
    centerX: (bounds.minX + bounds.maxX) * 0.5,
    centerZ: (bounds.minZ + bounds.maxZ) * 0.5,
    alongX: options.alongX,
    ridgeLength,
    run,
    rise,
    angle,
    slopeLength,
    roofThickness: options.roofThickness ?? 0.11,
    wallTopY: wallTopY + (options.yOffset ?? 0),
  };
}

function buildGableGeometry(roof: RoofData): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-roof.run, 0);
  shape.lineTo(0, roof.rise);
  shape.lineTo(roof.run, 0);
  shape.lineTo(-roof.run, 0);
  const geo = new THREE.ShapeGeometry(shape);
  if (roof.alongX) geo.rotateY(Math.PI / 2);
  return geo;
}

export default function Building({ progress, plan }: BuildingProps) {
  const groupRef = useRef<THREE.Group>(null);
  const validation = useMemo(() => validatePlan(plan), [plan]);

  const levelMap = useMemo(
    () => new Map(plan.levels.map((level) => [level.id, level])),
    [plan.levels]
  );

  const openingsByWall = useMemo(() => {
    const map = new Map<string, PlanOpening[]>();
    for (const opening of plan.openings) {
      const list = map.get(opening.wallId) ?? [];
      list.push(opening);
      map.set(opening.wallId, list);
    }
    return map;
  }, [plan.openings]);

  const walls = useMemo<WallRenderItem[]>(() => {
    return plan.walls.flatMap((wall) => {
      const level = levelMap.get(wall.levelId);
      if (!level) return [];

      const dir = wallDirection(wall);
      const length = wallLength(wall);
      const centerX = (wall.start.x + wall.end.x) * 0.5;
      const centerZ = (wall.start.z + wall.end.z) * 0.5;
      const centerY = level.elevation + wall.height * 0.5;
      const yaw = Math.atan2(dir.uz, dir.ux);
      const wallOpenings = openingsByWall.get(wall.id) ?? [];
      const wallGeo = buildWallGeometryWithOpenings(length, wall.height, wall.thickness, wallOpenings);
      const edgesGeo = new THREE.EdgesGeometry(wallGeo);

      return [
        {
          id: wall.id,
          wall,
          level,
          length,
          yaw,
          centerX,
          centerY,
          centerZ,
          dir,
          wallGeo,
          edgesGeo,
        },
      ];
    });
  }, [levelMap, openingsByWall, plan.walls]);

  const openings = useMemo<OpeningRenderItem[]>(() => {
    const wallMap = new Map(walls.map((wall) => [wall.id, wall]));
    return plan.openings.flatMap((opening) => {
      const host = wallMap.get(opening.wallId);
      if (!host) return [];

      const cx = host.wall.start.x + host.dir.ux * opening.centerOffset;
      const cz = host.wall.start.z + host.dir.uz * opening.centerOffset;
      const cy = host.level.elevation + opening.sillHeight + opening.height * 0.5;
      const hostCenterX = (host.wall.start.x + host.wall.end.x) * 0.5;
      const hostCenterZ = (host.wall.start.z + host.wall.end.z) * 0.5;
      const outSign = host.wall.type === "exterior"
        ? host.dir.nx * hostCenterX + host.dir.nz * hostCenterZ >= 0
          ? 1
          : -1
        : 0;

      return [
        {
          id: opening.id,
          type: opening.type,
          wallType: host.wall.type,
          width: opening.width,
          height: opening.height,
          sillHeight: opening.sillHeight,
          wallThickness: host.wall.thickness,
          outSign,
          x: cx,
          y: cy,
          z: cz,
          yaw: host.yaw,
        },
      ];
    });
  }, [plan.openings, walls]);

  const bounds = useMemo(() => getPlanBounds(plan), [plan]);
  const baseLevel = useMemo(() => {
    const sorted = [...plan.levels].sort((a, b) => a.elevation - b.elevation);
    return sorted[0];
  }, [plan.levels]);

  const levelBounds = useMemo(() => getLevelBounds(plan), [plan]);
  const sortedLevels = useMemo(
    () => [...plan.levels].sort((a, b) => a.elevation - b.elevation),
    [plan.levels]
  );
  const baseLevelId = sortedLevels[0]?.id ?? null;
  const topLevelId = sortedLevels[sortedLevels.length - 1]?.id ?? null;

  const levelMaxHeights = useMemo(() => {
    const out = new Map<string, number>();
    for (const level of sortedLevels) {
      const heights = plan.walls
        .filter((wall) => wall.levelId === level.id)
        .map((wall) => wall.height);
      if (heights.length > 0) out.set(level.id, Math.max(...heights));
    }
    return out;
  }, [plan.walls, sortedLevels]);

  const levelSlabs = useMemo(() => {
    return plan.levels
      .map((level) => {
        const b = levelBounds.get(level.id);
        if (!b || b.width <= 0 || b.depth <= 0) return null;
        return {
          id: level.id,
          x: (b.minX + b.maxX) * 0.5,
          z: (b.minZ + b.maxZ) * 0.5,
          y: level.elevation - 0.05,
          width: b.width + 0.2,
          depth: b.depth + 0.2,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [levelBounds, plan.levels]);

  const intermediateRoofSlabs = useMemo<RoofSlabData[]>(() => {
    if (sortedLevels.length === 0) return [];
    const topLevelId = sortedLevels[sortedLevels.length - 1]?.id;

    return sortedLevels
      .filter((level) => level.id !== topLevelId)
      .map((level) => {
        const b = levelBounds.get(level.id);
        const h = levelMaxHeights.get(level.id);
        if (!b || !h) return null;
        return {
          levelId: level.id,
          x: (b.minX + b.maxX) * 0.5,
          z: (b.minZ + b.maxZ) * 0.5,
          width: b.width + 0.34,
          depth: b.depth + 0.34,
          y: level.elevation + h + 0.045,
        };
      })
      .filter((item): item is RoofSlabData => Boolean(item));
  }, [levelBounds, levelMaxHeights, sortedLevels]);

  const planSourceLabel = useMemo(() => {
    const src = plan.source.trim();
    if (src.length <= 52) return src;
    return `${src.slice(0, 49)}...`;
  }, [plan.source]);

  const paperTexture = useMemo(() => makePaperTexture(1911), []);
  const sketchY = -2.485;
  const sketchWalls = useMemo(() => {
    if (!baseLevel) return [];
    return plan.walls.filter((wall) => wall.levelId === baseLevel.id);
  }, [baseLevel, plan.walls]);

  const roofVolumes = useMemo<RoofData[]>(() => {
    if (sortedLevels.length === 0) return [];
    const topLevel = sortedLevels[sortedLevels.length - 1];
    const topBounds = levelBounds.get(topLevel.id);
    if (!topBounds || topBounds.width <= 0 || topBounds.depth <= 0) return [];

    const topWalls = plan.walls.filter((wall) => wall.levelId === topLevel.id);
    if (topWalls.length === 0) return [];

    const topExteriorWalls = topWalls.filter((wall) => wall.type === "exterior");
    const maxWallHeight = Math.max(...topWalls.map((wall) => wall.height));
    const wallTopY = topLevel.elevation + maxWallHeight;
    const makeBounds = (minX: number, maxX: number, minZ: number, maxZ: number) => ({
      minX,
      maxX,
      minZ,
      maxZ,
      width: Math.max(0, maxX - minX),
      depth: Math.max(0, maxZ - minZ),
    });

    const topExteriorWallIds = new Set(topExteriorWalls.map((wall) => wall.id));
    const hasGarageDoor = plan.openings.some(
      (opening) =>
        opening.levelId === topLevel.id &&
        opening.type === "door" &&
        opening.width >= 2.3 &&
        topExteriorWallIds.has(opening.wallId)
    );

    if (hasGarageDoor && topExteriorWalls.length >= 6) {
      const verticalXs = uniqueSorted(
        topExteriorWalls
          .filter((wall) => Math.abs(wall.start.x - wall.end.x) <= 0.02)
          .map((wall) => wall.start.x)
      );
      const horizontalZs = uniqueSorted(
        topExteriorWalls
          .filter((wall) => Math.abs(wall.start.z - wall.end.z) <= 0.02)
          .map((wall) => wall.start.z)
      );

      const splitX =
        verticalXs.find((x) => x > topBounds.minX + 0.3 && x < topBounds.maxX - 0.3) ?? null;
      const frontZs = horizontalZs.filter((z) => z < topBounds.maxZ - 0.05);
      const mainFrontZ = frontZs.length > 0 ? frontZs[frontZs.length - 1] : null;

      if (splitX !== null && mainFrontZ !== null) {
        const mainBounds = makeBounds(topBounds.minX, splitX, topBounds.minZ, mainFrontZ);
        const garageBounds = makeBounds(splitX, topBounds.maxX, topBounds.minZ, topBounds.maxZ);
        const ridgeBounds = makeBounds(
          mainBounds.minX + 1.1,
          garageBounds.maxX - 1.1,
          topBounds.minZ + 0.14,
          Math.min(mainFrontZ + 0.12, topBounds.maxZ - 0.52)
        );

        const layeredRoofs = [
          buildRoofVolume(mainBounds, wallTopY, {
            id: "roof-main-gable",
            alongX: false,
            overhang: 0.46,
            riseScale: 0.42,
            minRise: 1.15,
            maxRise: 2.35,
            roofThickness: 0.11,
          }),
          buildRoofVolume(garageBounds, wallTopY, {
            id: "roof-garage-gable",
            alongX: false,
            overhang: 0.44,
            riseScale: 0.44,
            minRise: 1.05,
            maxRise: 2.25,
            roofThickness: 0.11,
          }),
          buildRoofVolume(ridgeBounds, wallTopY, {
            id: "roof-center-ridge",
            alongX: true,
            overhang: 0.3,
            riseScale: 0.27,
            minRise: 0.74,
            maxRise: 1.24,
            roofThickness: 0.09,
            yOffset: 0.08,
          }),
        ].filter((item): item is RoofData => Boolean(item));

        if (layeredRoofs.length > 0) return layeredRoofs;
      }
    }

    const frontWall = topExteriorWalls.reduce<PlanWall | null>((best, wall) => {
      const zAvg = (wall.start.z + wall.end.z) * 0.5;
      if (!best) return wall;
      const bestZAvg = (best.start.z + best.end.z) * 0.5;
      return zAvg > bestZAvg ? wall : best;
    }, null);

    const alongX = frontWall
      ? Math.abs(wallDirection(frontWall).ux) >= Math.abs(wallDirection(frontWall).uz)
      : topBounds.width >= topBounds.depth;
    const baseRoof = buildRoofVolume(topBounds, wallTopY, {
      id: `roof-${topLevel.id}`,
      alongX,
      overhang: 0.38,
      riseScale: 0.34,
      minRise: 0.9,
      maxRise: 2.05,
      roofThickness: 0.11,
    });

    return baseRoof ? [baseRoof] : [];
  }, [levelBounds, plan.openings, plan.walls, sortedLevels]);

  const roofRenderData = useMemo<RoofRenderData[]>(() => {
    return roofVolumes.map((roof) => ({
      ...roof,
      gableGeometry: buildGableGeometry(roof),
    }));
  }, [roofVolumes]);

  const facadeFronts = useMemo<FacadeFrontData[]>(() => {
    const openingsByWall = new Map<string, PlanSchema["openings"]>();
    for (const opening of plan.openings) {
      const list = openingsByWall.get(opening.wallId) ?? [];
      list.push(opening);
      openingsByWall.set(opening.wallId, list);
    }

    return sortedLevels.flatMap((level) => {
      const exteriorWalls = plan.walls.filter(
        (wall) => wall.levelId === level.id && wall.type === "exterior"
      );
      if (exteriorWalls.length === 0) return [];

      const wallData = exteriorWalls.map((wall) => {
        const avgZ = (wall.start.z + wall.end.z) * 0.5;
        const len = wallLength(wall);
        const dir = wallDirection(wall);
        return { wall, avgZ, len, dir };
      });

      const frontMostZ = Math.max(...wallData.map((item) => item.avgZ));
      const levelBox = levelBounds.get(level.id);
      const frontBand = levelBox ? Math.max(0.08, Math.min(2.7, levelBox.depth * 0.34)) : 0.08;
      const frontFacingWalls = wallData
        .filter(
          (item) =>
            Math.abs(item.dir.ux) >= Math.abs(item.dir.uz) && item.avgZ >= frontMostZ - frontBand
        )
        .sort((a, b) => b.avgZ - a.avgZ || b.len - a.len);

      const selectedWalls =
        frontFacingWalls.length > 0
          ? frontFacingWalls
          : [
              wallData.reduce((best, item) => {
                if (!best) return item;
                if (item.avgZ > best.avgZ + 0.02) return item;
                if (Math.abs(item.avgZ - best.avgZ) <= 0.02 && item.len > best.len) return item;
                return best;
              }, wallData[0]),
            ];

      return selectedWalls.map((selected) => {
        const wall = selected.wall;
        const centerX = (wall.start.x + wall.end.x) * 0.5;
        const centerZ = (wall.start.z + wall.end.z) * 0.5;
        const yaw = Math.atan2(selected.dir.uz, selected.dir.ux);
        const outSign = selected.dir.nx * centerX + selected.dir.nz * centerZ >= 0 ? 1 : -1;

        const wallOpenings = (openingsByWall.get(wall.id) ?? [])
          .map<FacadeOpeningData>((opening) => ({
            id: opening.id,
            type: opening.type,
            width: opening.width,
            height: opening.height,
            sillHeight: opening.sillHeight,
            localX: opening.centerOffset - selected.len * 0.5,
          }))
          .sort((a, b) => a.localX - b.localX);

        return {
          levelId: level.id,
          wallId: wall.id,
          length: selected.len,
          thickness: wall.thickness,
          yaw,
          centerX,
          centerZ,
          yBase: level.elevation,
          height: wall.height,
          yTop: level.elevation + wall.height,
          outSign,
          openings: wallOpenings,
        };
      });
    });
  }, [levelBounds, plan.openings, plan.walls, sortedLevels]);

  const frontEntryDecor = useMemo(() => {
    if (!baseLevelId) return null;
    const baseFronts = facadeFronts.filter((front) => front.levelId === baseLevelId);
    if (baseFronts.length === 0) return null;

    const candidateEntries = baseFronts.flatMap((front) =>
      front.openings
        .filter((opening) => opening.type === "door" && opening.width < 2.3)
        .map((opening) => {
          const penalty = opening.width < 1 ? 0.22 : 0;
          return {
            front,
            opening,
            score: Math.abs(opening.localX) + penalty,
          };
        })
    );
    if (candidateEntries.length === 0) return null;

    const entryData = candidateEntries.sort((a, b) => a.score - b.score)[0];
    const entryFront = entryData.front;
    const entry = entryData.opening;
    const garageFront =
      baseFronts.find((front) =>
        front.openings.some((opening) => opening.type === "door" && opening.width >= 2.3)
      ) ?? null;

    const entryX = entry.localX;
    const porchWidth = Math.min(
      5.2,
      Math.max(entry.width + 2.8, Math.min(3, entryFront.length - 1.25)),
      entryFront.length - 1.25
    );
    const porchDepth = 1.48;
    const canopyY = entryFront.yBase + 2.52;
    const porchMinX = entryX - porchWidth * 0.5 + 0.32;
    const porchMaxX = entryX + porchWidth * 0.5 - 0.32;

    const protectedZones = entryFront.openings.map((opening) => {
      const margin = opening.type === "door" ? 0.58 : 0.34;
      return {
        min: opening.localX - opening.width * 0.5 - margin,
        max: opening.localX + opening.width * 0.5 + margin,
      };
    });

    const nudgeOutsideZones = (value: number): number => {
      let x = THREE.MathUtils.clamp(value, porchMinX, porchMaxX);
      for (let i = 0; i < 8; i++) {
        const zone = protectedZones.find((item) => x > item.min && x < item.max);
        if (!zone) break;
        const toLeft = zone.min - 0.09;
        const toRight = zone.max + 0.09;
        const chooseLeft = Math.abs(x - toLeft) <= Math.abs(x - toRight);
        x = THREE.MathUtils.clamp(chooseLeft ? toLeft : toRight, porchMinX, porchMaxX);
      }
      return x;
    };

    // Entry columns follow common porch composition: pair flanking the door.
    const flankOffset = Math.max(1.06, entry.width * 0.5 + 0.44);
    const leftColumn = nudgeOutsideZones(entryX - flankOffset);
    const rightColumn = nudgeOutsideZones(entryX + flankOffset);
    const columnXs = [leftColumn, rightColumn].sort((a, b) => a - b);

    return {
      entryFront,
      garageFront,
      entryX,
      porchWidth,
      porchDepth,
      canopyY,
      columnXs,
    };
  }, [baseLevelId, facadeFronts]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const target = 0;
    const wobble = 0;
    groupRef.current.rotation.y = THREE.MathUtils.damp(
      groupRef.current.rotation.y,
      target + wobble,
      4.5,
      delta
    );
  });

  const p = progress;
  const liftProgress = THREE.MathUtils.smoothstep(p, 0.18, 0.9);
  const scaleY = THREE.MathUtils.lerp(0.01, 1, Math.pow(liftProgress, 0.68));
  const edgesFadeIn = THREE.MathUtils.smoothstep(p, 0.22, 0.52);
  const edgesFadeOut = THREE.MathUtils.smoothstep(p, 0.74, 0.96);
  const wireOpacity = THREE.MathUtils.lerp(0, 0.55, edgesFadeIn) * (1 - edgesFadeOut * 0.85);
  const solidOpacity = THREE.MathUtils.smoothstep(p, 0.28, 0.66);
  const openingOpacity = THREE.MathUtils.smoothstep(p, 0.36, 0.76);
  const roofOpacity = THREE.MathUtils.smoothstep(p, 0.34, 0.84);
  const facadeOpacity = THREE.MathUtils.smoothstep(p, 0.42, 0.9);
  const sketchOpacity = THREE.MathUtils.smoothstep(1 - p * 1.6, 0, 1) * 0.97;
  const dimTickLineOverhang = 0.12;
  const hasUpperLevels = sortedLevels.length > 1;
  const sketchInk = "#5A4B3A";

  const sketchExteriorDims = useMemo(() => {
    return sketchWalls
      .filter((wall) => wall.type === "exterior")
      .map((wall, index) => {
        const dir = wallDirection(wall);
        const len = wallLength(wall);
        const centerX = (wall.start.x + wall.end.x) * 0.5;
        const centerZ = (wall.start.z + wall.end.z) * 0.5;
        const outSign = dir.nx * centerX + dir.nz * centerZ >= 0 ? 1 : -1;
        const offset = 0.72;
        const ox = dir.nx * outSign * offset;
        const oz = dir.nz * outSign * offset;
        const dimStart: V3 = [wall.start.x + ox, sketchY, wall.start.z + oz];
        const dimEnd: V3 = [wall.end.x + ox, sketchY, wall.end.z + oz];
        const angle = Math.atan2(dir.uz, dir.ux);

        return {
          id: wall.id,
          index,
          len,
          dimStart,
          dimEnd,
          wallStart: [wall.start.x, sketchY, wall.start.z] as V3,
          wallEnd: [wall.end.x, sketchY, wall.end.z] as V3,
          labelPos: [
            (dimStart[0] + dimEnd[0]) * 0.5,
            sketchY,
            (dimStart[2] + dimEnd[2]) * 0.5,
          ] as V3,
          labelRot: -angle,
          tickAngle: angle + Math.PI * 0.25,
        };
      })
      .filter((item) => item.len >= 1.2);
  }, [sketchWalls, sketchY]);

  const sketchRoofDetails = useMemo(() => {
    return roofVolumes.map((roof) => {
      const halfX = roof.alongX ? roof.ridgeLength * 0.5 : roof.run;
      const halfZ = roof.alongX ? roof.run : roof.ridgeLength * 0.5;
      const minX = roof.centerX - halfX;
      const maxX = roof.centerX + halfX;
      const minZ = roof.centerZ - halfZ;
      const maxZ = roof.centerZ + halfZ;
      const pitch = roof.rise / Math.max(0.001, roof.run);

      const ridgeStart: V3 = roof.alongX
        ? [minX + 0.1, sketchY, roof.centerZ]
        : [roof.centerX, sketchY, minZ + 0.1];
      const ridgeEnd: V3 = roof.alongX
        ? [maxX - 0.1, sketchY, roof.centerZ]
        : [roof.centerX, sketchY, maxZ - 0.1];

      const hatchAFrom: V3 = roof.alongX
        ? [roof.centerX - 0.2, sketchY, roof.centerZ]
        : [roof.centerX, sketchY, roof.centerZ - 0.2];
      const hatchATo: V3 = roof.alongX
        ? [roof.centerX - 0.2, sketchY, minZ + 0.24]
        : [minX + 0.24, sketchY, roof.centerZ - 0.2];
      const hatchBFrom: V3 = roof.alongX
        ? [roof.centerX + 0.2, sketchY, roof.centerZ]
        : [roof.centerX, sketchY, roof.centerZ + 0.2];
      const hatchBTo: V3 = roof.alongX
        ? [roof.centerX + 0.2, sketchY, maxZ - 0.24]
        : [maxX - 0.24, sketchY, roof.centerZ + 0.2];

      return {
        id: roof.id,
        corners: {
          a: [minX, sketchY, minZ] as V3,
          b: [maxX, sketchY, minZ] as V3,
          c: [maxX, sketchY, maxZ] as V3,
          d: [minX, sketchY, maxZ] as V3,
        },
        ridgeStart,
        ridgeEnd,
        hatchAFrom,
        hatchATo,
        hatchBFrom,
        hatchBTo,
        pitchLabel: `pend. ${pitch.toFixed(2)}`,
        pitchPos: [roof.centerX, sketchY, maxZ + 0.22] as V3,
      };
    });
  }, [roofVolumes, sketchY]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.51, 0]} receiveShadow>
        <planeGeometry args={[50, 50]} />
        <meshBasicMaterial color="#FAFAF7" toneMapped={false} />
      </mesh>
      <gridHelper
        args={[50, 100, "#E8E3DA", "#F3EFE8"]}
        position={[0, -2.5, 0]}
        visible={sketchOpacity < 0.04}
      />

      <group visible={sketchOpacity > 0.01}>
        {paperTexture && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, sketchY - 0.01, 0]}>
            <planeGeometry args={[50, 50]} />
            <meshBasicMaterial
              map={paperTexture}
              transparent
              opacity={sketchOpacity * 0.82}
              depthWrite={false}
            />
          </mesh>
        )}

        {sketchWalls.map((wall, index) => (
          <group key={`sk-wall-${wall.id}`}>
            <SketchLine
              from={[wall.start.x, sketchY, wall.start.z]}
              to={[wall.end.x, sketchY, wall.end.z]}
              seed={7301 + index * 17}
              color={sketchInk}
              opacity={sketchOpacity * (wall.type === "exterior" ? 0.94 : 0.72)}
              roughness={wall.type === "exterior" ? 1.05 : 1.3}
              passes={wall.type === "exterior" ? 3 : 2}
              overshoot={wall.type === "exterior" ? 0.08 : 0.04}
            />
            {wall.type === "exterior" && (
              <SketchLine
                from={[wall.start.x, sketchY, wall.start.z]}
                to={[wall.end.x, sketchY, wall.end.z]}
                seed={8301 + index * 11}
                color={sketchInk}
                opacity={sketchOpacity * 0.26}
                roughness={1.45}
                passes={2}
              />
            )}
          </group>
        ))}

        {sketchRoofDetails.map((roof, index) => (
          <group key={`sk-roof-${roof.id}`}>
            <SketchLine
              from={roof.corners.a}
              to={roof.corners.b}
              seed={9601 + index * 43}
              color={sketchInk}
              opacity={sketchOpacity * 0.55}
              roughness={1.18}
              passes={2}
            />
            <SketchLine
              from={roof.corners.b}
              to={roof.corners.c}
              seed={9602 + index * 43}
              color={sketchInk}
              opacity={sketchOpacity * 0.55}
              roughness={1.18}
              passes={2}
            />
            <SketchLine
              from={roof.corners.c}
              to={roof.corners.d}
              seed={9603 + index * 43}
              color={sketchInk}
              opacity={sketchOpacity * 0.55}
              roughness={1.18}
              passes={2}
            />
            <SketchLine
              from={roof.corners.d}
              to={roof.corners.a}
              seed={9604 + index * 43}
              color={sketchInk}
              opacity={sketchOpacity * 0.55}
              roughness={1.18}
              passes={2}
            />
            <SketchLine
              from={roof.ridgeStart}
              to={roof.ridgeEnd}
              seed={9701 + index * 43}
              color={sketchInk}
              opacity={sketchOpacity * 0.72}
              roughness={0.95}
              passes={2}
            />
            <SketchLine
              from={roof.hatchAFrom}
              to={roof.hatchATo}
              seed={9711 + index * 43}
              color={sketchInk}
              opacity={sketchOpacity * 0.35}
              roughness={1.4}
              passes={2}
            />
            <SketchLine
              from={roof.hatchBFrom}
              to={roof.hatchBTo}
              seed={9712 + index * 43}
              color={sketchInk}
              opacity={sketchOpacity * 0.35}
              roughness={1.4}
              passes={2}
            />
            <Text
              position={roof.pitchPos}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.12}
              color={sketchInk}
              anchorX="center"
              anchorY="middle"
              fillOpacity={sketchOpacity * 0.64}
            >
              {roof.pitchLabel}
            </Text>
          </group>
        ))}

        <SketchLine
          from={[bounds.minX - dimTickLineOverhang, sketchY, bounds.maxZ + 1.1]}
          to={[bounds.maxX + dimTickLineOverhang, sketchY, bounds.maxZ + 1.1]}
          seed={9001}
          color={sketchInk}
          opacity={sketchOpacity * 0.8}
          roughness={1.05}
          passes={2}
        />
        <SketchLine
          from={[bounds.minX, sketchY, bounds.maxZ]}
          to={[bounds.minX, sketchY, bounds.maxZ + 1.25]}
          seed={9002}
          color={sketchInk}
          opacity={sketchOpacity * 0.62}
          roughness={0.9}
        />
        <SketchLine
          from={[bounds.maxX, sketchY, bounds.maxZ]}
          to={[bounds.maxX, sketchY, bounds.maxZ + 1.25]}
          seed={9003}
          color={sketchInk}
          opacity={sketchOpacity * 0.62}
          roughness={0.9}
        />
        <SketchTick
          at={[bounds.minX, sketchY, bounds.maxZ + 1.1]}
          angle={Math.PI * 0.25}
          size={0.24}
          seed={9101}
          color={sketchInk}
          opacity={sketchOpacity * 0.9}
        />
        <SketchTick
          at={[bounds.maxX, sketchY, bounds.maxZ + 1.1]}
          angle={Math.PI * 0.25}
          size={0.24}
          seed={9102}
          color={sketchInk}
          opacity={sketchOpacity * 0.9}
        />

        <SketchLine
          from={[bounds.maxX + 1.1, sketchY, bounds.minZ - dimTickLineOverhang]}
          to={[bounds.maxX + 1.1, sketchY, bounds.maxZ + dimTickLineOverhang]}
          seed={9004}
          color={sketchInk}
          opacity={sketchOpacity * 0.8}
          roughness={1.05}
          passes={2}
        />
        <SketchLine
          from={[bounds.maxX, sketchY, bounds.minZ]}
          to={[bounds.maxX + 1.25, sketchY, bounds.minZ]}
          seed={9005}
          color={sketchInk}
          opacity={sketchOpacity * 0.6}
          roughness={0.9}
        />
        <SketchLine
          from={[bounds.maxX, sketchY, bounds.maxZ]}
          to={[bounds.maxX + 1.25, sketchY, bounds.maxZ]}
          seed={9006}
          color={sketchInk}
          opacity={sketchOpacity * 0.6}
          roughness={0.9}
        />
        <SketchTick
          at={[bounds.maxX + 1.1, sketchY, bounds.minZ]}
          angle={Math.PI * 0.75}
          size={0.24}
          seed={9103}
          color={sketchInk}
          opacity={sketchOpacity * 0.9}
        />
        <SketchTick
          at={[bounds.maxX + 1.1, sketchY, bounds.maxZ]}
          angle={Math.PI * 0.75}
          size={0.24}
          seed={9104}
          color={sketchInk}
          opacity={sketchOpacity * 0.9}
        />

        {sketchExteriorDims.map((dim) => (
          <group key={`sk-ext-dim-${dim.id}`}>
            <SketchLine
              from={dim.wallStart}
              to={dim.dimStart}
              seed={9801 + dim.index * 17}
              color={sketchInk}
              opacity={sketchOpacity * 0.36}
              roughness={1.18}
              passes={2}
            />
            <SketchLine
              from={dim.wallEnd}
              to={dim.dimEnd}
              seed={9802 + dim.index * 17}
              color={sketchInk}
              opacity={sketchOpacity * 0.36}
              roughness={1.18}
              passes={2}
            />
            <SketchLine
              from={dim.dimStart}
              to={dim.dimEnd}
              seed={9803 + dim.index * 17}
              color={sketchInk}
              opacity={sketchOpacity * 0.62}
              roughness={1.08}
              passes={2}
              overshoot={0.06}
            />
            <SketchTick
              at={dim.dimStart}
              angle={dim.tickAngle}
              size={0.2}
              seed={9804 + dim.index * 17}
              color={sketchInk}
              opacity={sketchOpacity * 0.86}
            />
            <SketchTick
              at={dim.dimEnd}
              angle={dim.tickAngle}
              size={0.2}
              seed={9805 + dim.index * 17}
              color={sketchInk}
              opacity={sketchOpacity * 0.86}
            />
            <Text
              position={dim.labelPos}
              rotation={[-Math.PI / 2, 0, dim.labelRot]}
              fontSize={0.12}
              color={sketchInk}
              anchorX="center"
              anchorY="middle"
              fillOpacity={sketchOpacity * 0.74}
            >
              {formatMeters(dim.len)}
            </Text>
          </group>
        ))}

        <SketchLine
          from={[bounds.minX - 1.6, sketchY, 0]}
          to={[bounds.minX - 0.3, sketchY, 0]}
          seed={9401}
          color={sketchInk}
          opacity={sketchOpacity * 0.13}
          roughness={1.9}
        />
        <SketchLine
          from={[bounds.maxX + 0.35, sketchY, 0.18]}
          to={[bounds.maxX + 1.8, sketchY, 0.2]}
          seed={9402}
          color={sketchInk}
          opacity={sketchOpacity * 0.13}
          roughness={1.85}
        />
        <SketchLine
          from={[0, sketchY, bounds.minZ - 1.75]}
          to={[0.25, sketchY, bounds.minZ - 0.35]}
          seed={9403}
          color={sketchInk}
          opacity={sketchOpacity * 0.11}
          roughness={1.95}
        />

        <Text
          position={[(bounds.minX + bounds.maxX) * 0.5, sketchY, bounds.maxZ + 1.43]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={0.24}
          color={sketchInk}
          anchorX="center"
          anchorY="middle"
          fillOpacity={sketchOpacity * 0.95}
        >
          {formatMeters(bounds.width)}
        </Text>

        <Text
          position={[bounds.maxX + 1.43, sketchY, (bounds.minZ + bounds.maxZ) * 0.5]}
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          fontSize={0.24}
          color={sketchInk}
          anchorX="center"
          anchorY="middle"
          fillOpacity={sketchOpacity * 0.95}
        >
          {formatMeters(bounds.depth)}
        </Text>

        <Text
          position={[bounds.minX - 0.1, sketchY, bounds.minZ - 0.94]}
          rotation={[-Math.PI / 2, 0, -0.02]}
          fontSize={0.17}
          color={sketchInk}
          anchorX="left"
          anchorY="middle"
          fillOpacity={sketchOpacity * 0.86}
        >
          {`${plan.name} · ${planSourceLabel}`}
        </Text>

        <Text
          position={[bounds.maxX - 0.2, sketchY, bounds.minZ - 0.92]}
          rotation={[-Math.PI / 2, 0, 0.028]}
          fontSize={0.14}
          color={sketchInk}
          anchorX="right"
          anchorY="middle"
          fillOpacity={sketchOpacity * 0.62}
        >
          {"esc. 1:100 · rev. b"}
        </Text>
      </group>

      <group ref={groupRef} scale={[1, scaleY, 1]} position={[0, -2.5 + liftProgress * 2.5, 0]}>
        {levelSlabs.map((slab) => (
          <mesh key={`slab-${slab.id}`} position={[slab.x, slab.y, slab.z]} receiveShadow castShadow>
            <boxGeometry args={[slab.width, 0.1, slab.depth]} />
            <meshPhysicalMaterial
              color={slab.id === "ground" ? "#D7D2C8" : "#DCD7CE"}
              roughness={0.82}
              metalness={0.02}
              transparent
              opacity={solidOpacity * 0.88}
              envMapIntensity={0.25}
            />
          </mesh>
        ))}

        {walls.map((item) => (
          <group key={item.id}>
            <mesh
              geometry={item.wallGeo}
              position={[item.centerX, item.centerY, item.centerZ]}
              rotation={[0, item.yaw, 0]}
              castShadow
              receiveShadow
            >
              <meshPhysicalMaterial
                color={item.wall.type === "exterior" ? "#F0EBE2" : "#E7E1D7"}
                roughness={0.88}
                metalness={0.01}
                clearcoat={0.04}
                clearcoatRoughness={0.85}
                transparent
                opacity={solidOpacity}
                envMapIntensity={0.35}
              />
            </mesh>

            <lineSegments
              geometry={item.edgesGeo}
              position={[item.centerX, item.centerY, item.centerZ]}
              rotation={[0, item.yaw, 0]}
            >
              <lineBasicMaterial color={sketchInk} transparent opacity={wireOpacity} />
            </lineSegments>
          </group>
        ))}

        {facadeFronts.map((front) => {
            const faceBase = front.outSign * (front.thickness * 0.5);
            const edgeInset = Math.min(0.34, front.length * 0.055);
            const corniceDepth = 0.12;
            const corniceZ = faceBase + front.outSign * (corniceDepth * 0.5 + 0.02);
            const isGround = front.levelId === baseLevelId;
            const isTop = front.levelId === topLevelId;

            return (
              <group
                key={`facade-front-${front.levelId}-${front.wallId}`}
                position={[front.centerX, 0, front.centerZ]}
                rotation={[0, front.yaw, 0]}
              >
                {isGround && (
                  <mesh
                    position={[0, front.yBase + 0.08, faceBase + front.outSign * 0.08]}
                    castShadow
                    receiveShadow
                  >
                    <boxGeometry args={[front.length + 0.56, 0.12, 0.16]} />
                    <meshPhysicalMaterial
                      color="#897663"
                      roughness={0.74}
                      metalness={0.03}
                      clearcoat={0.05}
                      clearcoatRoughness={0.56}
                      transparent
                      opacity={facadeOpacity * 0.9}
                    />
                  </mesh>
                )}

                {[-1, 1].map((side) => (
                  <mesh
                    key={`facade-edge-${front.levelId}-${side}`}
                    position={[
                      side * (front.length * 0.5 - edgeInset),
                      front.yBase + front.height * 0.5,
                      faceBase + front.outSign * 0.075,
                    ]}
                    castShadow
                    receiveShadow
                  >
                    <boxGeometry args={[0.22, front.height - 0.12, 0.13]} />
                    <meshPhysicalMaterial
                      color="#5A493A"
                      roughness={0.56}
                      metalness={0.2}
                      clearcoat={0.12}
                      clearcoatRoughness={0.42}
                      transparent
                      opacity={facadeOpacity * 0.9}
                    />
                  </mesh>
                ))}

                <mesh
                  position={[0, front.yTop - 0.06, corniceZ]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[front.length + 0.58, 0.12, corniceDepth]} />
                  <meshPhysicalMaterial
                    color="#726352"
                    roughness={0.52}
                    metalness={0.32}
                    clearcoat={0.14}
                    clearcoatRoughness={0.35}
                    transparent
                    opacity={facadeOpacity * 0.88}
                    envMapIntensity={0.58}
                  />
                </mesh>

                {front.openings.map((opening) => {
                  const yCenter = front.yBase + opening.sillHeight + opening.height * 0.5;

                  return (
                    <group key={`facade-open-${front.levelId}-${opening.id}`} position={[opening.localX, yCenter, 0]}>
                      {opening.type === "window" && (
                        <mesh
                          position={[0, -opening.height * 0.5 - 0.08, faceBase + front.outSign * 0.13]}
                          castShadow
                          receiveShadow
                        >
                          <boxGeometry args={[opening.width + 0.34, 0.06, 0.2]} />
                          <meshPhysicalMaterial
                            color="#8F7C69"
                            roughness={0.68}
                            metalness={0.05}
                            clearcoat={0.06}
                            transparent
                            opacity={facadeOpacity * 0.78}
                          />
                        </mesh>
                      )}

                      {hasUpperLevels && isTop && opening.type === "window" && (
                        <mesh
                          position={[0, opening.height * 0.5 + 0.2, faceBase + front.outSign * 0.28]}
                          castShadow
                        >
                          <boxGeometry args={[opening.width + 0.3, 0.05, 0.5]} />
                          <meshPhysicalMaterial
                            color="#363C44"
                            roughness={0.38}
                            metalness={0.62}
                            clearcoat={0.1}
                            clearcoatRoughness={0.32}
                            transparent
                            opacity={facadeOpacity * 0.86}
                          />
                        </mesh>
                      )}
                    </group>
                  );
                })}
              </group>
            );
          })}

        {frontEntryDecor && (
          <>
            <group
              position={[frontEntryDecor.entryFront.centerX, 0, frontEntryDecor.entryFront.centerZ]}
              rotation={[0, frontEntryDecor.entryFront.yaw, 0]}
            >
              <mesh
                position={[
                  frontEntryDecor.entryX,
                  frontEntryDecor.entryFront.yBase + 0.05,
                  frontEntryDecor.entryFront.outSign * (frontEntryDecor.entryFront.thickness * 0.5 + 0.58),
                ]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[frontEntryDecor.porchWidth, 0.1, frontEntryDecor.porchDepth]} />
                <meshPhysicalMaterial
                  color="#CFC6B8"
                  roughness={0.9}
                  metalness={0.01}
                  transparent
                  opacity={facadeOpacity * 0.86}
                />
              </mesh>

              <mesh
                position={[
                  frontEntryDecor.entryX,
                  frontEntryDecor.canopyY,
                  frontEntryDecor.entryFront.outSign *
                    (frontEntryDecor.entryFront.thickness * 0.5 + frontEntryDecor.porchDepth * 0.52),
                ]}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[frontEntryDecor.porchWidth * 0.94, 0.1, frontEntryDecor.porchDepth * 0.68]} />
                <meshPhysicalMaterial
                  color="#F1ECE2"
                  roughness={0.82}
                  metalness={0.02}
                  clearcoat={0.04}
                  clearcoatRoughness={0.64}
                  transparent
                  opacity={facadeOpacity * 0.92}
                />
              </mesh>

              {frontEntryDecor.columnXs.map((columnX, index) => (
                <mesh
                  key={`porch-col-${index}`}
                  position={[
                    columnX,
                    frontEntryDecor.entryFront.yBase + 1.22,
                    frontEntryDecor.entryFront.outSign *
                      (frontEntryDecor.entryFront.thickness * 0.5 + frontEntryDecor.porchDepth * 0.84),
                  ]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[0.14, 2.44, 0.14]} />
                  <meshPhysicalMaterial
                    color="#E7E0D3"
                    roughness={0.64}
                    metalness={0.04}
                    clearcoat={0.08}
                    clearcoatRoughness={0.44}
                    transparent
                    opacity={facadeOpacity * 0.96}
                  />
                </mesh>
              ))}
            </group>

            {frontEntryDecor.garageFront && (
              <group
                position={[frontEntryDecor.garageFront.centerX, 0, frontEntryDecor.garageFront.centerZ]}
                rotation={[0, frontEntryDecor.garageFront.yaw, 0]}
              >
                <mesh
                  position={[
                    0,
                    frontEntryDecor.garageFront.yTop + 0.5,
                    frontEntryDecor.garageFront.outSign * (frontEntryDecor.garageFront.thickness * 0.5 + 0.1),
                  ]}
                  castShadow
                >
                  <boxGeometry args={[0.36, 0.8, 0.08]} />
                  <meshPhysicalMaterial
                    color="#9DB2C6"
                    roughness={0.1}
                    metalness={0}
                    transmission={0.74}
                    thickness={0.2}
                    ior={1.45}
                    transparent
                    opacity={openingOpacity * 0.84}
                    emissive="#B8CBD9"
                    emissiveIntensity={openingOpacity * 0.12}
                    depthWrite={false}
                  />
                </mesh>
              </group>
            )}
          </>
        )}

        {intermediateRoofSlabs.map((slab) => (
          <mesh
            key={`roof-slab-${slab.levelId}`}
            position={[slab.x, slab.y, slab.z]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[slab.width, 0.09, slab.depth]} />
            <meshPhysicalMaterial
              color="#D4CCC0"
              roughness={0.84}
              metalness={0.03}
              clearcoat={0.06}
              clearcoatRoughness={0.78}
              transparent
              opacity={solidOpacity * 0.96}
              envMapIntensity={0.3}
            />
          </mesh>
        ))}

        {roofRenderData.map((roof) => (
          <group key={roof.id} position={[roof.centerX, 0, roof.centerZ]}>
            {[-1, 1].map((side) =>
              roof.alongX ? (
                <mesh
                  key={`roof-slope-${roof.id}-${side}`}
                  position={[
                    0,
                    roof.wallTopY + roof.rise * 0.5 + roof.roofThickness * 0.2,
                    side * roof.run * 0.5,
                  ]}
                  rotation={[side > 0 ? roof.angle : -roof.angle, 0, 0]}
                  castShadow
                >
                  <boxGeometry
                    args={[roof.ridgeLength + 0.12, roof.roofThickness, roof.slopeLength + 0.1]}
                  />
                  <meshPhysicalMaterial
                    color={roof.id === "roof-center-ridge" ? "#4A4E55" : "#3D4148"}
                    roughness={0.58}
                    metalness={0.62}
                    clearcoat={0.12}
                    clearcoatRoughness={0.38}
                    transparent
                    opacity={roofOpacity}
                    envMapIntensity={0.95}
                  />
                </mesh>
              ) : (
                <mesh
                  key={`roof-slope-${roof.id}-${side}`}
                  position={[
                    side * roof.run * 0.5,
                    roof.wallTopY + roof.rise * 0.5 + roof.roofThickness * 0.2,
                    0,
                  ]}
                  rotation={[0, 0, side > 0 ? -roof.angle : roof.angle]}
                  castShadow
                >
                  <boxGeometry
                    args={[roof.slopeLength + 0.1, roof.roofThickness, roof.ridgeLength + 0.12]}
                  />
                  <meshPhysicalMaterial
                    color="#3D4148"
                    roughness={0.58}
                    metalness={0.62}
                    clearcoat={0.12}
                    clearcoatRoughness={0.38}
                    transparent
                    opacity={roofOpacity}
                    envMapIntensity={0.95}
                  />
                </mesh>
              )
            )}

            <mesh
              position={[0, roof.wallTopY + roof.rise + roof.roofThickness * 0.38, 0]}
              castShadow
            >
              <boxGeometry
                args={
                  roof.alongX
                    ? [roof.ridgeLength + 0.2, 0.06, 0.08]
                    : [0.08, 0.06, roof.ridgeLength + 0.2]
                }
              />
              <meshPhysicalMaterial
                color="#1F2328"
                roughness={0.45}
                metalness={0.88}
                transparent
                opacity={roofOpacity}
                envMapIntensity={1}
              />
            </mesh>

            {roof.alongX ? (
              <>
                <mesh
                  geometry={roof.gableGeometry}
                  position={[roof.ridgeLength * 0.5, roof.wallTopY, 0]}
                  castShadow
                >
                  <meshPhysicalMaterial
                    color="#DCCFBF"
                    roughness={0.86}
                    metalness={0.02}
                    transparent
                    opacity={solidOpacity}
                  />
                </mesh>
                <mesh
                  geometry={roof.gableGeometry}
                  position={[-roof.ridgeLength * 0.5, roof.wallTopY, 0]}
                  rotation={[0, Math.PI, 0]}
                  castShadow
                >
                  <meshPhysicalMaterial
                    color="#DCCFBF"
                    roughness={0.86}
                    metalness={0.02}
                    transparent
                    opacity={solidOpacity}
                  />
                </mesh>
              </>
            ) : (
              <>
                <mesh
                  geometry={roof.gableGeometry}
                  position={[0, roof.wallTopY, roof.ridgeLength * 0.5]}
                  castShadow
                >
                  <meshPhysicalMaterial
                    color="#DCCFBF"
                    roughness={0.86}
                    metalness={0.02}
                    transparent
                    opacity={solidOpacity}
                  />
                </mesh>
                <mesh
                  geometry={roof.gableGeometry}
                  position={[0, roof.wallTopY, -roof.ridgeLength * 0.5]}
                  rotation={[0, Math.PI, 0]}
                  castShadow
                >
                  <meshPhysicalMaterial
                    color="#DCCFBF"
                    roughness={0.86}
                    metalness={0.02}
                    transparent
                    opacity={solidOpacity}
                  />
                </mesh>
              </>
            )}
          </group>
        ))}

        {openings.map((opening) => {
          const isExterior = opening.wallType === "exterior";
          const side = isExterior ? (opening.outSign === 0 ? 1 : opening.outSign) : 0;
          const frameDepth = Math.max(0.052, Math.min(0.1, opening.wallThickness * 0.62));
          const frameMember = Math.max(0.05, Math.min(0.09, opening.width * 0.045));
          const innerW = Math.max(0.12, opening.width - frameMember * 2.05);
          const innerH = Math.max(0.12, opening.height - frameMember * 2.05);
          const frameZ = isExterior
            ? side * (opening.wallThickness * 0.5 - frameDepth * 0.5 - 0.008)
            : 0;
          const glassDepth = Math.max(0.022, frameDepth * 0.34);
          const glassZ = frameZ - side * frameDepth * 0.12;
          const verticalMullionCount =
            opening.width >= 2.3 ? 2 : opening.width >= 1.45 ? 1 : 0;
          const horizontalRailCount = opening.height >= 1.5 ? 1 : 0;
          const doorLeafDepth = Math.max(0.045, Math.min(0.075, opening.wallThickness * 0.36));
          const doorLeafZ = isExterior
            ? side * (opening.wallThickness * 0.5 - doorLeafDepth * 0.5 - 0.01)
            : 0;
          const doorFrameDepth = Math.max(0.06, Math.min(0.11, opening.wallThickness * 0.68));
          const doorFrameMember = Math.max(0.055, Math.min(0.095, opening.width * 0.055));
          const doorInnerW = Math.max(0.18, opening.width - doorFrameMember * 1.9);
          const doorInnerH = Math.max(0.18, opening.height - doorFrameMember * 1.35);
          const isGarageDoor = opening.type === "door" && opening.width >= 2.3;
          const doorFrameColor = isGarageDoor ? "#ECE7DE" : "#2F343A";
          const doorFrameMetalness = isGarageDoor ? 0.08 : 0.62;
          const doorFrameRoughness = isGarageDoor ? 0.72 : 0.32;
          const doorFrameZ = isExterior
            ? side * (opening.wallThickness * 0.5 - doorFrameDepth * 0.5 - 0.008)
            : 0;
          const sillDepth = 0.2;
          const sillZ = isExterior
            ? side * (opening.wallThickness * 0.5 + sillDepth * 0.5 - 0.01)
            : 0;

          return (
            <group
              key={opening.id}
              position={[opening.x, opening.y, opening.z]}
              rotation={[0, opening.yaw, 0]}
            >
              {opening.type === "window" ? (
                <group>
                  {[-1, 1].map((dir) => (
                    <mesh
                      key={`window-jamb-${opening.id}-${dir}`}
                      position={[
                        dir * (innerW * 0.5 + frameMember * 0.5),
                        0,
                        frameZ,
                      ]}
                    >
                      <boxGeometry args={[frameMember, innerH + frameMember * 1.15, frameDepth]} />
                      <meshPhysicalMaterial
                        color="#262D34"
                        roughness={0.3}
                        metalness={0.82}
                        clearcoat={0.16}
                        clearcoatRoughness={0.26}
                        transparent
                        opacity={openingOpacity}
                        envMapIntensity={0.95}
                      />
                    </mesh>
                  ))}

                  {[-1, 1].map((dir) => (
                    <mesh
                      key={`window-head-${opening.id}-${dir}`}
                      position={[
                        0,
                        dir * (innerH * 0.5 + frameMember * 0.5),
                        frameZ,
                      ]}
                    >
                      <boxGeometry args={[innerW + frameMember * 2.05, frameMember, frameDepth]} />
                      <meshPhysicalMaterial
                        color="#262D34"
                        roughness={0.3}
                        metalness={0.82}
                        clearcoat={0.16}
                        clearcoatRoughness={0.26}
                        transparent
                        opacity={openingOpacity}
                        envMapIntensity={0.95}
                      />
                    </mesh>
                  ))}

                  {Array.from({ length: verticalMullionCount }).map((_, i) => {
                    const step = innerW / (verticalMullionCount + 1);
                    const x = -innerW * 0.5 + step * (i + 1);
                    return (
                      <mesh key={`window-vmullion-${opening.id}-${i}`} position={[x, 0, frameZ]}>
                        <boxGeometry args={[frameMember * 0.62, innerH, frameDepth * 0.88]} />
                        <meshPhysicalMaterial
                          color="#273039"
                          roughness={0.34}
                          metalness={0.78}
                          clearcoat={0.13}
                          clearcoatRoughness={0.3}
                          transparent
                          opacity={openingOpacity * 0.96}
                          envMapIntensity={0.9}
                        />
                      </mesh>
                    );
                  })}

                  {Array.from({ length: horizontalRailCount }).map((_, i) => {
                    const y = -innerH * 0.16 + i * 0.001;
                    return (
                      <mesh key={`window-hrail-${opening.id}-${i}`} position={[0, y, frameZ]}>
                        <boxGeometry args={[innerW, frameMember * 0.52, frameDepth * 0.88]} />
                        <meshPhysicalMaterial
                          color="#273039"
                          roughness={0.34}
                          metalness={0.78}
                          clearcoat={0.13}
                          clearcoatRoughness={0.3}
                          transparent
                          opacity={openingOpacity * 0.96}
                          envMapIntensity={0.9}
                        />
                      </mesh>
                    );
                  })}

                  <mesh position={[0, 0, glassZ]}>
                    <boxGeometry args={[innerW - frameMember * 0.28, innerH - frameMember * 0.28, glassDepth]} />
                    <meshPhysicalMaterial
                      color="#90AFC7"
                      roughness={0.06}
                      metalness={0}
                      transmission={0.9}
                      thickness={0.28}
                      ior={1.47}
                      transparent
                      opacity={openingOpacity}
                      emissive="#AFC2D2"
                      emissiveIntensity={openingOpacity * 0.14}
                      depthWrite={false}
                    />
                  </mesh>

                  {isExterior && (
                    <mesh
                      position={[0, -opening.height * 0.5 - 0.08, sillZ]}
                      castShadow
                      receiveShadow
                    >
                      <boxGeometry args={[opening.width + 0.24, 0.06, sillDepth]} />
                      <meshPhysicalMaterial
                        color="#8F7D6B"
                        roughness={0.72}
                        metalness={0.04}
                        clearcoat={0.05}
                        transparent
                        opacity={openingOpacity * 0.86}
                      />
                    </mesh>
                  )}
                </group>
              ) : (
                <group>
                  {[-1, 1].map((dir) => (
                    <mesh
                      key={`door-jamb-${opening.id}-${dir}`}
                      position={[
                        dir * (doorInnerW * 0.5 + doorFrameMember * 0.5),
                        0,
                        doorFrameZ,
                      ]}
                    >
                      <boxGeometry
                        args={[doorFrameMember, doorInnerH + doorFrameMember * 0.92, doorFrameDepth]}
                      />
                      <meshPhysicalMaterial
                        color={doorFrameColor}
                        roughness={doorFrameRoughness}
                        metalness={doorFrameMetalness}
                        clearcoat={0.12}
                        clearcoatRoughness={0.3}
                        transparent
                        opacity={openingOpacity * 0.95}
                        envMapIntensity={0.86}
                      />
                    </mesh>
                  ))}

                  <mesh
                    position={[0, doorInnerH * 0.5 + doorFrameMember * 0.5, doorFrameZ]}
                  >
                    <boxGeometry args={[doorInnerW + doorFrameMember * 2.02, doorFrameMember, doorFrameDepth]} />
                    <meshPhysicalMaterial
                      color={doorFrameColor}
                      roughness={doorFrameRoughness}
                      metalness={doorFrameMetalness}
                      clearcoat={0.12}
                      clearcoatRoughness={0.3}
                      transparent
                      opacity={openingOpacity * 0.95}
                      envMapIntensity={0.86}
                    />
                  </mesh>

                  {isGarageDoor ? (
                    <>
                      <mesh position={[0, 0, doorLeafZ]}>
                        <boxGeometry args={[doorInnerW, doorInnerH, Math.max(0.055, doorLeafDepth)]} />
                        <meshPhysicalMaterial
                          color="#D8D4CC"
                          roughness={0.62}
                          metalness={0.16}
                          clearcoat={0.08}
                          clearcoatRoughness={0.48}
                          transparent
                          opacity={openingOpacity}
                        />
                      </mesh>

                      {Array.from({ length: 4 }).map((_, i) => {
                        const t = (i + 1) / 5;
                        const y = -doorInnerH * 0.5 + doorInnerH * t;
                        return (
                          <mesh
                            key={`garage-panel-${opening.id}-${i}`}
                            position={[0, y, doorLeafZ + (side === 0 ? 1 : side) * 0.015]}
                          >
                            <boxGeometry args={[doorInnerW * 0.98, 0.02, 0.022]} />
                            <meshPhysicalMaterial
                              color="#B7B0A4"
                              roughness={0.5}
                              metalness={0.22}
                              transparent
                              opacity={openingOpacity * 0.95}
                            />
                          </mesh>
                        );
                      })}

                      {(() => {
                        const sectionCount = doorInnerW >= 4 ? 3 : 2;
                        const sectionW = doorInnerW / sectionCount;
                        const crossHeight = doorInnerH * 0.54;
                        const diagLen = Math.hypot(sectionW * 0.68, crossHeight * 0.72);
                        const angle = Math.atan2(crossHeight * 0.72, sectionW * 0.68);
                        const braceW = Math.max(0.024, sectionW * 0.06);
                        const z = doorLeafZ + (side === 0 ? 1 : side) * 0.022;
                        const y = -doorInnerH * 0.1;

                        return (
                          <>
                            {Array.from({ length: sectionCount - 1 }).map((_, i) => {
                              const x = -doorInnerW * 0.5 + sectionW * (i + 1);
                              return (
                                <mesh key={`garage-divider-${opening.id}-${i}`} position={[x, 0, z]}>
                                  <boxGeometry args={[0.02, doorInnerH * 0.92, 0.02]} />
                                  <meshPhysicalMaterial
                                    color="#A79F92"
                                    roughness={0.52}
                                    metalness={0.2}
                                    transparent
                                    opacity={openingOpacity * 0.92}
                                  />
                                </mesh>
                              );
                            })}

                            {Array.from({ length: sectionCount }).map((_, i) => {
                              const x = -doorInnerW * 0.5 + sectionW * (i + 0.5);
                              return (
                                <group key={`garage-x-brace-${opening.id}-${i}`} position={[x, y, z]}>
                                  <mesh rotation={[0, 0, angle]}>
                                    <boxGeometry args={[diagLen, braceW, 0.02]} />
                                    <meshPhysicalMaterial
                                      color="#8D8579"
                                      roughness={0.58}
                                      metalness={0.16}
                                      transparent
                                      opacity={openingOpacity * 0.88}
                                    />
                                  </mesh>
                                  <mesh rotation={[0, 0, -angle]}>
                                    <boxGeometry args={[diagLen, braceW, 0.02]} />
                                    <meshPhysicalMaterial
                                      color="#8D8579"
                                      roughness={0.58}
                                      metalness={0.16}
                                      transparent
                                      opacity={openingOpacity * 0.88}
                                    />
                                  </mesh>
                                </group>
                              );
                            })}
                          </>
                        );
                      })()}

                      {Array.from({ length: 4 }).map((_, i) => {
                        const liteW = doorInnerW * 0.16;
                        const gap = doorInnerW * 0.03;
                        const rowW = liteW * 4 + gap * 3;
                        const x = -rowW * 0.5 + liteW * 0.5 + i * (liteW + gap);
                        return (
                          <mesh
                            key={`garage-lite-${opening.id}-${i}`}
                            position={[
                              x,
                              doorInnerH * 0.32,
                              doorLeafZ + (side === 0 ? 1 : side) * 0.03,
                            ]}
                          >
                            <boxGeometry args={[liteW, 0.2, 0.02]} />
                            <meshPhysicalMaterial
                              color="#9CB2C3"
                              roughness={0.08}
                              metalness={0}
                              transmission={0.76}
                              thickness={0.2}
                              ior={1.46}
                              transparent
                              opacity={openingOpacity * 0.88}
                              emissive="#BFD0DB"
                              emissiveIntensity={openingOpacity * 0.08}
                              depthWrite={false}
                            />
                          </mesh>
                        );
                      })}

                      {isExterior &&
                        [-1, 1].map((s) => (
                          <group
                            key={`garage-lantern-${opening.id}-${s}`}
                            position={[
                              s * (opening.width * 0.5 + 0.24),
                              doorInnerH * 0.18,
                              doorFrameZ + side * (doorFrameDepth * 0.66),
                            ]}
                          >
                            <mesh>
                              <boxGeometry args={[0.08, 0.24, 0.08]} />
                              <meshPhysicalMaterial
                                color="#171B20"
                                roughness={0.24}
                                metalness={0.82}
                                clearcoat={0.14}
                                clearcoatRoughness={0.24}
                                transparent
                                opacity={openingOpacity}
                              />
                            </mesh>
                            <mesh position={[0, 0.02, 0]}>
                              <boxGeometry args={[0.048, 0.11, 0.048]} />
                              <meshPhysicalMaterial
                                color="#F7E6BF"
                                roughness={0.12}
                                metalness={0}
                                transmission={0.64}
                                thickness={0.12}
                                ior={1.4}
                                emissive="#FFE2A8"
                                emissiveIntensity={openingOpacity * 0.38}
                                transparent
                                opacity={openingOpacity * 0.9}
                                depthWrite={false}
                              />
                            </mesh>
                          </group>
                        ))}
                    </>
                  ) : (
                    <>
                      <mesh position={[0, 0, doorLeafZ]}>
                        <boxGeometry args={[doorInnerW, doorInnerH, doorLeafDepth]} />
                        <meshPhysicalMaterial
                          color="#715342"
                          roughness={0.58}
                          metalness={0.08}
                          clearcoat={0.1}
                          clearcoatRoughness={0.4}
                          transparent
                          opacity={openingOpacity}
                        />
                      </mesh>

                      <mesh
                        position={[
                          doorInnerW * 0.38,
                          -0.02,
                          doorLeafZ + (side === 0 ? 1 : side) * doorLeafDepth * 0.58,
                        ]}
                        rotation={[Math.PI / 2, 0, 0]}
                      >
                        <cylinderGeometry args={[0.012, 0.012, 0.12, 12]} />
                        <meshPhysicalMaterial
                          color="#151A1F"
                          roughness={0.18}
                          metalness={0.94}
                          transparent
                          opacity={openingOpacity}
                        />
                      </mesh>
                    </>
                  )}

                  {isExterior && (
                    <mesh position={[0, -doorInnerH * 0.5 - 0.05, sillZ]} receiveShadow>
                      <boxGeometry args={[opening.width + 0.16, 0.04, 0.24]} />
                      <meshPhysicalMaterial
                        color="#8E8478"
                        roughness={0.82}
                        metalness={0.02}
                        transparent
                        opacity={openingOpacity * 0.9}
                      />
                    </mesh>
                  )}
                </group>
              )}
            </group>
          );
        })}
      </group>

      {!validation.isValid && (
        <Text
          position={[0, 4.9, 0]}
          fontSize={0.32}
          color="#B33A3A"
          anchorX="center"
          anchorY="middle"
          fillOpacity={0.95}
        >
          {`Plan inválido: ${validation.issues.filter((issue) => issue.severity === "error").length} errores`}
        </Text>
      )}
    </group>
  );
}
