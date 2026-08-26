"use client";

import { useMemo, useRef, useState, useEffect, Suspense } from "react";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { Environment, ContactShadows, Lightformer } from "@react-three/drei";
import { EffectComposer, SSAO, Bloom } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import styled from "styled-components";
import Building from "./Building";
import PlanImporter from "./PlanImporter";
import { getPlanById } from "@/lib/plan/catalog";
import { formatMeters, getPlanBounds, validatePlan, type PlanSchema } from "@/lib/plan/schema";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const Section = styled.section`
  position: relative;
  background: var(--bg);
`;

const CanvasWrapper = styled.div`
  position: relative;
  width: 72vw;
  height: min(calc(72vw * 11 / 16), calc(100vh - 60px));
  margin: 0 auto;
  overflow: hidden;

  @media (max-width: 768px) {
    width: 94vw;
    height: min(calc(94vw * 11 / 16), calc(100vh - 60px));
  }
`;

const BrushRevealCanvas = styled.canvas`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 11;
`;

const SignatureWrap = styled.div<{ $visible: boolean }>`
  position: absolute;
  bottom: 88px;
  left: 64px;
  z-index: 14;
  pointer-events: none;
  opacity: ${(p) => (p.$visible ? 1 : 0)};
  transform: translateY(${(p) => (p.$visible ? 0 : 10)}px);
  transition: opacity 1s ease-out 0.3s, transform 1s ease-out 0.3s;

  @media (max-width: 768px) {
    left: 20px;
    bottom: 60px;
  }
`;

const SignatureTitle = styled.h4`
  font-family: "Syne", sans-serif;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #fff;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.45), 0 0 2px rgba(0, 0, 0, 0.3);
  margin-bottom: 8px;

  @keyframes signatureReveal {
    from {
      clip-path: inset(0 100% 0 0);
    }
    to {
      clip-path: inset(0 0% 0 0);
    }
  }
  animation: signatureReveal 1.4s cubic-bezier(0.22, 0.61, 0.36, 1) 0.4s both;
`;

const SignatureSub = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.78);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.4);
  line-height: 1.6;

  @keyframes subtitleFade {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  animation: subtitleFade 0.8s ease-out 1.2s both;
`;

const Labels = styled.div`
  position: absolute;
  bottom: 48px;
  right: 56px;
  z-index: 10;
  pointer-events: none;
  text-align: right;

  @media (max-width: 768px) {
    right: 16px;
    bottom: 32px;
  }
`;

const Label = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 4px;
`;

const LabelTitle = styled.h3`
  font-family: "Syne", sans-serif;
  font-size: 24px;
  font-weight: 700;
  color: var(--text);
`;

const ProgressBar = styled.div<{ $progress: number }>`
  position: absolute;
  right: 56px;
  top: 50%;
  transform: translateY(-50%);
  width: 2px;
  height: 200px;
  background: var(--border);
  z-index: 10;

  &::after {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: ${(p) => p.$progress * 100}%;
    background: var(--accent);
    transition: height 0.1s;
  }

  @media (max-width: 768px) {
    right: 16px;
    height: 120px;
  }
`;

const ViewLabel = styled.div<{ $progress: number }>`
  position: absolute;
  right: 56px;
  top: calc(50% - 120px);
  z-index: 10;
  text-align: right;
  pointer-events: none;

  @media (max-width: 768px) {
    right: 16px;
    top: calc(50% - 80px);
  }

  span {
    font-family: "JetBrains Mono", monospace;
    font-size: 9px;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--text-muted);
    display: block;
    margin-bottom: 4px;
  }

  strong {
    font-family: "Syne", sans-serif;
    font-size: 13px;
    font-weight: 600;
    color: ${(p) => (p.$progress > 0.5 ? "var(--accent)" : "var(--text)")};
    transition: color 0.3s;
  }
`;

const PlanPanel = styled.div`
  position: absolute;
  top: 36px;
  left: 56px;
  z-index: 12;
  pointer-events: auto;
  width: min(420px, calc(100vw - 96px));
  border: 1px solid rgba(224, 221, 216, 0.95);
  background: rgba(250, 248, 244, 0.92);
  backdrop-filter: blur(10px);
  padding: 14px 14px 12px;

  @media (max-width: 768px) {
    left: 12px;
    width: min(360px, calc(100vw - 40px));
  }
`;

const ImporterWrap = styled.div`
  position: absolute;
  top: 36px;
  right: 56px;
  z-index: 12;
  width: min(430px, calc(100vw - 96px));
  pointer-events: auto;

  @media (max-width: 1100px) {
    top: 250px;
  }
`;

const PanelLabel = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 9px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 8px;
`;

const MiniButton = styled.button`
  border: 1px solid var(--border);
  background: #fff;
  color: var(--text);
  font-family: "JetBrains Mono", monospace;
  font-size: 9px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  padding: 6px 8px;
  cursor: pointer;
  margin-bottom: 8px;
`;

const MiniButtonRow = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
`;

const PlanMeta = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
  line-height: 1.4;
  margin-bottom: 8px;
`;

const ValidationTag = styled.p<{ $ok: boolean }>`
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${(p) => (p.$ok ? "#3F6B3A" : "#9F3D33")};
`;

interface BrushPath {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  width: number;
  alpha: number;
  order: number;
  length: number;
}

type BrushCurve = Pick<BrushPath, "x0" | "y0" | "cx" | "cy" | "x1" | "y1">;

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeBrushPaths(width: number, height: number): BrushPath[] {
  const rnd = seededRandom(width * 31 + height * 17 + 913);
  const paths: BrushPath[] = [];
  const minSize = Math.min(width, height);

  const makePath = (
    curve: BrushCurve,
    strokeWidth: number,
    alpha: number,
    order: number
  ): BrushPath => ({
    ...curve,
    width: strokeWidth,
    alpha,
    order,
    length: quadraticLength(curve),
  });

  // Main brush passes: horizontal/diagonal strokes marching from top to bottom.
  // Extend 8% beyond canvas bounds so edges are fully painted.
  const overflow = height * 0.08;
  const fullH = height + overflow * 2;
  const bands = Math.max(22, Math.round(fullH / 34));
  for (let band = 0; band < bands; band++) {
    const bandT = (band + 0.5) / bands;
    const baseY = -overflow + bandT * fullH + (rnd() - 0.5) * height * 0.012;
    const passes = 2 + (rnd() > 0.48 ? 1 : 0);
    const directionBase = band % 2 === 0 ? 1 : -1;

    for (let pass = 0; pass < passes; pass++) {
      const dir = pass % 2 === 0 ? directionBase : -directionBase;
      const laneOffset = (pass - (passes - 1) * 0.5) * minSize * 0.026;
      const y0 = baseY + laneOffset + (rnd() - 0.5) * minSize * 0.04;
      const y1 = y0 + (rnd() - 0.5) * minSize * 0.08;

      const startOffset = width * (0.13 + rnd() * 0.06);
      const endOffset = width * (0.11 + rnd() * 0.08);
      const x0 = dir > 0 ? -startOffset : width + startOffset;
      const x1 = dir > 0 ? width + endOffset : -endOffset;
      const cx = (x0 + x1) * 0.5 + (rnd() - 0.5) * width * 0.08;
      const cy = (y0 + y1) * 0.5 + (rnd() - 0.5) * minSize * 0.14;

      paths.push(
        makePath(
          { x0, y0, cx, cy, x1, y1 },
          minSize * (0.021 + rnd() * 0.02),
          0.64 + rnd() * 0.24,
          bandT + pass * 0.0025 + rnd() * 0.0018
        )
      );
    }
  }

  // Secondary short strokes to break uniformity while preserving top-down reveal.
  const detailBands = Math.max(16, Math.round(fullH / 48));
  for (let i = 0; i < detailBands; i++) {
    const t = (i + 0.5) / detailBands;
    const y = -overflow + t * fullH + (rnd() - 0.5) * height * 0.018;
    const xMid = width * (0.12 + rnd() * 0.76);
    const len = width * (0.2 + rnd() * 0.28);
    const angle = (rnd() - 0.5) * 0.32;
    const halfDx = Math.cos(angle) * len * 0.5;
    const halfDy = Math.sin(angle) * len * 0.5;

    const x0 = xMid - halfDx;
    const y0 = y - halfDy;
    const x1 = xMid + halfDx;
    const y1 = y + halfDy;
    const cx = (x0 + x1) * 0.5 + (rnd() - 0.5) * width * 0.03;
    const cy = (y0 + y1) * 0.5 + (rnd() - 0.5) * minSize * 0.08;

    paths.push(
      makePath(
        { x0, y0, cx, cy, x1, y1 },
        minSize * (0.016 + rnd() * 0.016),
        0.52 + rnd() * 0.22,
        t + 0.006 + rnd() * 0.003
      )
    );
  }

  return paths.sort((a, b) => a.order - b.order);
}

function hash01(value: number) {
  const x = Math.sin(value) * 43758.5453123;
  return x - Math.floor(x);
}

function quadraticPoint(path: BrushCurve, t: number) {
  const omt = 1 - t;
  return {
    x: omt * omt * path.x0 + 2 * omt * t * path.cx + t * t * path.x1,
    y: omt * omt * path.y0 + 2 * omt * t * path.cy + t * t * path.y1,
  };
}

function quadraticTangent(path: BrushCurve, t: number) {
  return {
    x: 2 * (1 - t) * (path.cx - path.x0) + 2 * t * (path.x1 - path.cx),
    y: 2 * (1 - t) * (path.cy - path.y0) + 2 * t * (path.y1 - path.cy),
  };
}

function quadraticLength(path: BrushCurve) {
  let total = 0;
  let prev = quadraticPoint(path, 0);
  const segments = 24;
  for (let i = 1; i <= segments; i++) {
    const p = quadraticPoint(path, i / segments);
    total += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return total;
}

function makeBrushStamp(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const size = 256;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const cx = size / 2;
  const cy = size / 2;
  const rnd = seededRandom(7771);

  ctx.clearRect(0, 0, size, size);

  // Base elliptical shape with soft radial falloff
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, cx * 0.88);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.3, "rgba(255,255,255,0.88)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.82, "rgba(255,255,255,0.18)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, cx * 0.85, cy * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bristle streaks — long thin lines simulating individual hairs
  ctx.globalCompositeOperation = "source-atop";
  const bristleCount = 38;
  for (let i = 0; i < bristleCount; i++) {
    const offsetY = (i / bristleCount - 0.5) * size * 0.48;
    const wobble = (rnd() - 0.5) * size * 0.06;
    const alpha = 0.12 + rnd() * 0.28;
    const lineW = 0.6 + rnd() * 1.8;

    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    ctx.moveTo(cx * 0.18, cy + offsetY + wobble);
    ctx.quadraticCurveTo(
      cx + (rnd() - 0.5) * size * 0.12,
      cy + offsetY + (rnd() - 0.5) * size * 0.08,
      size * 0.82 + rnd() * size * 0.06,
      cy + offsetY + (rnd() - 0.5) * size * 0.1
    );
    ctx.stroke();
  }

  // Edge irregularities — erode edges for organic broken look
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 90; i++) {
    const angle = rnd() * Math.PI * 2;
    const dist = cx * (0.62 + rnd() * 0.38);
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist * 0.6;
    const r = 1.5 + rnd() * 5;
    ctx.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Paint speckles — tiny dots within the brush body
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 60; i++) {
    const x = cx * 0.3 + rnd() * size * 0.55;
    const y = cy * 0.5 + rnd() * size * 0.35;
    const r = 0.5 + rnd() * 2;
    ctx.fillStyle = `rgba(255,255,255,${0.06 + rnd() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function BrushRevealLayer({ phaseProgress }: { phaseProgress: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const brushRef = useRef<HTMLCanvasElement | null>(null);
  const maskRef = useRef<HTMLCanvasElement | null>(null);
  const pathsRef = useRef<BrushPath[]>([]);
  const revealTargetRef = useRef(0);
  const revealRef = useRef(0);
  const lastDrawnRef = useRef(-1);
  const rafRef = useRef(0);
  const [ready, setReady] = useState(false);

  const revealTarget = useMemo(() => {
    const eased = THREE.MathUtils.smoothstep(phaseProgress, 0.14, 1);
    return Math.pow(eased, 1.1);
  }, [phaseProgress]);

  useEffect(() => {
    revealTargetRef.current = revealTarget;
  }, [revealTarget]);

  useEffect(() => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      imageRef.current = image;
      setReady(true);
    };
    image.src = "/brocha.webp";
  }, []);

  useEffect(() => {
    brushRef.current = makeBrushStamp();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !ready) return;

    const drawPath = (
      maskCtx: CanvasRenderingContext2D,
      brush: HTMLCanvasElement,
      path: BrushPath,
      strength: number
    ) => {
      if (strength <= 0) return;

      const spacing = Math.max(3, path.width * 0.14);
      const count = Math.max(4, Math.ceil((path.length * strength) / spacing));

      for (let i = 0; i <= count; i++) {
        const t = (i / count) * strength;
        const pos = quadraticPoint(path, t);
        const tan = quadraticTangent(path, t);
        const baseAngle = Math.atan2(tan.y, tan.x);
        const seed = path.order * 113 + i * 1.73;

        const strokePos = t / Math.max(0.001, strength);
        const pressure = 1 - Math.pow(2 * strokePos - 1, 4) * 0.35;

        const jitterA = (hash01(seed) - 0.5) * 0.38;
        const jitterW = (0.8 + hash01(seed + 11.4) * 0.7) * pressure;
        const jitterH = (0.7 + hash01(seed + 17.9) * 0.55) * pressure;
        const lateral = (hash01(seed + 4.8) - 0.5) * path.width * 0.36;
        const normalX = -Math.sin(baseAngle);
        const normalY = Math.cos(baseAngle);
        const x = pos.x + normalX * lateral;
        const y = pos.y + normalY * lateral;
        const bw = path.width * 2.6 * jitterW;
        const bh = path.width * 1.85 * jitterH;

        const loadFade = 1 - strokePos * 0.25;
        const alphaJitter = 0.58 + hash01(seed + 22.2) * 0.4;

        maskCtx.save();
        maskCtx.translate(x, y);
        maskCtx.rotate(baseAngle + jitterA);
        maskCtx.globalAlpha = path.alpha * alphaJitter * loadFade * pressure;
        maskCtx.drawImage(brush, -bw * 0.5, -bh * 0.5, bw, bh);
        maskCtx.restore();
      }
    };

    const render = () => {
      const image = imageRef.current;
      const brush = brushRef.current;
      if (!image || !brush) return;

      // Smooth interpolation toward target for fluid motion
      const target = revealTargetRef.current;
      revealRef.current += (target - revealRef.current) * 0.08;
      // Snap to target when very close to avoid endless micro-updates
      if (Math.abs(target - revealRef.current) < 0.0005) revealRef.current = target;
      const reveal = revealRef.current;

      // Skip redraw if reveal hasn't changed meaningfully
      if (Math.abs(reveal - lastDrawnRef.current) < 0.002 && lastDrawnRef.current >= 0) return;
      lastDrawnRef.current = reveal;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        maskRef.current = document.createElement("canvas");
        maskRef.current.width = w;
        maskRef.current.height = h;
        pathsRef.current = makeBrushPaths(w, h);
      }

      const ctx = canvas.getContext("2d");
      const mask = maskRef.current;
      if (!ctx || !mask) return;
      const maskCtx = mask.getContext("2d");
      if (!maskCtx) return;

      ctx.clearRect(0, 0, w, h);
      if (reveal <= 0) return;

      const paths = pathsRef.current;
      if (paths.length === 0) return;

      maskCtx.clearRect(0, 0, w, h);
      const exact = reveal * paths.length;
      const full = Math.floor(exact);
      const partial = exact - full;

      for (let i = 0; i < full; i++) drawPath(maskCtx, brush, paths[i], 1);
      if (full < paths.length) drawPath(maskCtx, brush, paths[full], partial);

      const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight);
      const drawW = image.naturalWidth * scale;
      const drawH = image.naturalHeight * scale;
      const dx = (w - drawW) * 0.5;
      const dy = (h - drawH) * 0.5 + h * 0.02;

      // Fill entire canvas so no background peeks through
      ctx.fillStyle = "#FAFAF7";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mask, 0, 0);
      ctx.globalCompositeOperation = "source-over";

      ctx.drawImage(image, dx, dy, drawW, drawH);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mask, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    };

    // Use rAF loop instead of re-rendering on every state change
    const tick = () => {
      render();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    const onResize = () => {
      lastDrawnRef.current = -1; // force redraw on resize
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(canvas);
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafRef.current);
      resizeObserver.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [ready]);

  return <BrushRevealCanvas ref={canvasRef} />;
}

function CameraController({ progress, span }: { progress: number; span: number }) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3());
  const targetLookAt = useRef(new THREE.Vector3());

  const topPos = useMemo(
    () => new THREE.Vector3(0, Math.max(15, span * 1.5), 0.1),
    [span]
  );
  const perspPos = useMemo(
    () => new THREE.Vector3(span * 0.72, Math.max(5, span * 0.55), span * 0.95),
    [span]
  );
  const diagPos = useMemo(
    () => new THREE.Vector3(span * 1.05, Math.max(3.6, span * 0.46), span * 1.42),
    [span]
  );

  useFrame(() => {
    const p = progress;
    const topLook = new THREE.Vector3(0, 0.2, 0);
    const perspLook = new THREE.Vector3(0, 1.1, 0);
    const diagLook = new THREE.Vector3(0, 1.55, 0);

    if (p <= 0.5) {
      const t = Math.pow(p * 2, 0.72);
      targetPos.current.lerpVectors(topPos, perspPos, t);
      targetLookAt.current.lerpVectors(topLook, perspLook, t);
    } else {
      const t = THREE.MathUtils.smoothstep((p - 0.5) * 2, 0, 1);
      targetPos.current.lerpVectors(perspPos, diagPos, t);
      targetLookAt.current.lerpVectors(perspLook, diagLook, t);
    }

    camera.position.lerp(targetPos.current, 0.05);
    camera.lookAt(targetLookAt.current);
  });

  return null;
}

function SceneContent({ progress, planSpan, plan }: { progress: number; planSpan: number; plan: PlanSchema }) {
  return (
    <>
      <CameraController progress={progress} span={planSpan} />

      <ambientLight intensity={0.16} color="#ECE7DD" />

      <directionalLight
        position={[10, 16, 9]}
        intensity={1.35}
        color="#FFF4DE"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0001}
        shadow-normalBias={0.02}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />

      <directionalLight position={[-7, 9, -6]} intensity={0.44} color="#D7E2EA" />
      <directionalLight position={[-3, 7, -11]} intensity={0.28} color="#FFE8D0" />

      <Building progress={progress} plan={plan} />

      <ContactShadows
        position={[0, -2.5, 0]}
        opacity={progress * 0.45}
        scale={45}
        blur={2.2}
        far={16}
      />

      <Environment preset="city" environmentIntensity={0.48} background={false}>
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#FFF8F0"
          scale={11}
          position={[0, 12, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.62}
          color="#CFE1EE"
          scale={7}
          position={[-9, 5, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.8}
          color="#FFE0C2"
          scale={8}
          position={[0, 6, -10]}
        />
      </Environment>

      <EffectComposer enableNormalPass>
        <SSAO
          blendFunction={BlendFunction.MULTIPLY}
          samples={12}
          rings={3}
          radius={9}
          intensity={0.52}
          luminanceInfluence={0.45}
          bias={0.035}
        />
        <Bloom
          intensity={0.1}
          luminanceThreshold={0.94}
          luminanceSmoothing={0.08}
          mipmapBlur
        />
      </EffectComposer>
    </>
  );
}

interface Scene3DProps {
  adminControls?: boolean;
}

export default function Scene3D({ adminControls = false }: Scene3DProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [importedPlan, setImportedPlan] = useState<PlanSchema | null>(null);
  const [showImporter, setShowImporter] = useState(false);
  const heroPlan = useMemo(() => getPlanById("real-modern-residence"), []);

  const selectedPlan = importedPlan ?? heroPlan;

  const bounds = useMemo(() => getPlanBounds(selectedPlan), [selectedPlan]);
  const validation = useMemo(() => validatePlan(selectedPlan), [selectedPlan]);
  const planSpan = useMemo(
    () => Math.max(bounds.width, bounds.depth, 8),
    [bounds.depth, bounds.width]
  );

  const onApplyImportedPlan = (plan: PlanSchema) => {
    setImportedPlan(plan);
  };

  const wrapperRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const trigger = ScrollTrigger.create({
        trigger: wrapperRef.current,
        start: "top 24px",
        end: "+=2000",
        pin: true,
        scrub: 2.5,
        onUpdate: (self) => {
          setProgress(self.progress);
        },
      });
      return () => trigger.kill();
    },
    { scope: sectionRef }
  );

  const modelProgress = useMemo(
    () => THREE.MathUtils.clamp(progress / 0.58, 0, 1),
    [progress]
  );

  const finalSketchProgress = useMemo(() => {
    // Brush reveal spans progress 0.58–0.74, leaving 26% of scroll to appreciate the result
    const raw = THREE.MathUtils.clamp((progress - 0.58) / 0.16, 0, 1);
    return Math.pow(raw, 1.4);
  }, [progress]);

  // Hide 3D canvas once brush reveal is mostly done
  const canvas3dOpacity = finalSketchProgress > 0.85 ? 0 : 1;

  // Hide labels/progress during final phase
  const showLabels = progress < 0.74;

  const labelText =
    progress < 0.12
      ? "Plano técnico"
      : progress < 0.30
        ? "Elevando estructura..."
      : progress < 0.50
          ? "Materializando..."
          : "Render 3D";

  const errorCount = validation.issues.filter((issue) => issue.severity === "error").length;
  const warningCount = validation.issues.filter((issue) => issue.severity === "warning").length;

  return (
    <Section ref={sectionRef} id="proyectos">
      <CanvasWrapper ref={wrapperRef}>
        {adminControls && (
          <>
            <PlanPanel>
              <PanelLabel>Diseñador de Planos</PanelLabel>
              <MiniButtonRow>
                <MiniButton onClick={() => setShowImporter((prev) => !prev)}>
                  {showImporter ? "Ocultar importador" : "Mostrar importador"}
                </MiniButton>
                <MiniButton onClick={() => setImportedPlan(null)} disabled={!importedPlan}>
                  Restaurar modelo base
                </MiniButton>
              </MiniButtonRow>
              <PlanMeta>
                {`Modelo: ${importedPlan ? "Importado temporal" : "Base hero"}`}
                <br />
                {`Fuente: ${selectedPlan.source}`}
                <br />
                {`Huella: ${formatMeters(bounds.width)} × ${formatMeters(bounds.depth)} · Niveles: ${selectedPlan.levels.length}`}
                <br />
                {`Muros: ${selectedPlan.walls.length} · Aberturas: ${selectedPlan.openings.length}`}
                <br />
                {"Mejoras auto: fachada · entrada · cubierta"}
              </PlanMeta>
              <ValidationTag $ok={validation.isValid}>
                {validation.isValid
                  ? `Validado: 0 errores${warningCount > 0 ? ` · ${warningCount} warnings` : ""}`
                  : `Inconsistencias: ${errorCount} errores · ${warningCount} warnings`}
              </ValidationTag>
            </PlanPanel>

            {showImporter && (
              <ImporterWrap>
                <PlanImporter onApplyPlan={onApplyImportedPlan} />
              </ImporterWrap>
            )}
          </>
        )}

        {showLabels && (
          <>
            <Labels>
              <Label>Vista interactiva</Label>
              <LabelTitle>{labelText}</LabelTitle>
            </Labels>

            <ViewLabel $progress={progress}>
              <span>Modo</span>
              <strong>
                {progress < 0.30 ? "2D" : "3D"}
              </strong>
            </ViewLabel>

            <ProgressBar $progress={progress} />
          </>
        )}

        <Canvas
          camera={{ fov: 45, near: 0.1, far: 150, position: [0, Math.max(16, planSpan * 1.4), 0.1] }}
          dpr={[1, 2]}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.1,
          }}
          style={{
            background: "var(--bg)",
            opacity: canvas3dOpacity,
            transition: "opacity 0.6s ease-out",
          }}
          shadows
        >
          <Suspense fallback={null}>
            <SceneContent progress={modelProgress} planSpan={planSpan} plan={selectedPlan} />
          </Suspense>
        </Canvas>

        <BrushRevealLayer phaseProgress={finalSketchProgress} />

        {progress >= 0.74 && (
          <SignatureWrap $visible={progress >= 0.76}>
            <SignatureTitle>Transición Artística — IA</SignatureTitle>
            <SignatureSub>
              Render generado por IA sobre las bases del diseño
              <br />
              Pipeline custom
            </SignatureSub>
          </SignatureWrap>
        )}
      </CanvasWrapper>
    </Section>
  );
}
