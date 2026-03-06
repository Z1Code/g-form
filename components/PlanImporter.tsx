"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import styled from "styled-components";
import { importPlanFromRaster, type RasterImportResult } from "@/lib/plan/importer";
import { validatePlan, type PlanSchema } from "@/lib/plan/schema";

interface PlanImporterProps {
  onApplyPlan: (plan: PlanSchema) => void;
}

interface P2 {
  x: number;
  y: number;
}

const Panel = styled.div`
  border: 1px solid rgba(224, 221, 216, 0.95);
  background: rgba(250, 248, 244, 0.92);
  backdrop-filter: blur(10px);
  padding: 12px;
  max-height: calc(100vh - 72px);
  overflow: auto;
`;

const Label = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 9px;
  letter-spacing: 0.17em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 6px;
`;

const Title = styled.p`
  font-family: "Syne", sans-serif;
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 10px;
`;

const Input = styled.input`
  width: 100%;
  border: 1px solid var(--border);
  padding: 8px 9px;
  font-family: "JetBrains Mono", monospace;
  font-size: 11px;
  color: var(--text);
  background: #fff;
  margin-bottom: 8px;
`;

const NumberInput = styled(Input)`
  width: 130px;
  margin-bottom: 0;
`;

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
`;

const CanvasWrap = styled.div`
  width: 100%;
  border: 1px solid var(--border);
  background: #f6f4ef;
  margin-bottom: 8px;
  overflow: hidden;
`;

const Canvas = styled.canvas`
  width: 100%;
  display: block;
  cursor: crosshair;
`;

const Small = styled.p`
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  color: var(--text-muted);
  line-height: 1.45;
  margin-bottom: 8px;
`;

const Status = styled.p<{ $ok?: boolean; $warn?: boolean }>`
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  margin-bottom: 8px;
  color: ${(p) => (p.$ok ? "#3F6B3A" : p.$warn ? "#9F3D33" : "var(--text-muted)")};
`;

const ButtonRow = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
`;

const Button = styled.button`
  border: 1px solid var(--border);
  background: #fff;
  color: var(--text);
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 8px 10px;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const PrimaryButton = styled(Button)`
  background: var(--text);
  color: var(--bg);
  border-color: var(--text);
`;

const TextArea = styled.textarea`
  width: 100%;
  min-height: 170px;
  border: 1px solid var(--border);
  background: #fff;
  color: var(--text);
  padding: 9px;
  font-family: "JetBrains Mono", monospace;
  font-size: 10px;
  line-height: 1.5;
  resize: vertical;
`;

function drawCross(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 5, y);
  ctx.lineTo(x + 5, y);
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x, y + 5);
  ctx.stroke();
}

export default function PlanImporter({ onApplyPlan }: PlanImporterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imagePath, setImagePath] = useState("/planta.png");
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [points, setPoints] = useState<P2[]>([]);
  const [knownDistanceM, setKnownDistanceM] = useState("12");
  const [result, setResult] = useState<RasterImportResult | null>(null);
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);

  useEffect(() => {
    let canceled = false;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (canceled) return;
      setImageEl(img);
      setImageError(null);
    };
    img.onerror = () => {
      if (canceled) return;
      setImageEl(null);
      setImageError(`No se pudo cargar ${imagePath}`);
    };
    img.src = imagePath;
    return () => {
      canceled = true;
    };
  }, [imagePath]);

  const metersPerPixel = useMemo(() => {
    if (points.length !== 2) return null;
    const known = Number(knownDistanceM);
    if (!Number.isFinite(known) || known <= 0) return null;
    const d = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
    if (d < 1) return null;
    return known / d;
  }, [knownDistanceM, points]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imageEl;
    if (!canvas || !img) return;

    const maxW = 420;
    const scale = Math.min(1, maxW / img.naturalWidth);
    const drawW = Math.max(1, Math.floor(img.naturalWidth * scale));
    const drawH = Math.max(1, Math.floor(img.naturalHeight * scale));
    canvas.width = drawW;
    canvas.height = drawH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, drawW, drawH);
    ctx.drawImage(img, 0, 0, drawW, drawH);

    const mapX = (x: number) => (x / img.naturalWidth) * drawW;
    const mapY = (y: number) => (y / img.naturalHeight) * drawH;

    if (result) {
      for (const wall of result.preview.walls) {
        ctx.beginPath();
        ctx.strokeStyle = wall.type === "exterior" ? "#18A097" : "#2D78C8";
        ctx.lineWidth = wall.type === "exterior" ? 2.2 : 1.5;
        ctx.moveTo(mapX(wall.x1), mapY(wall.y1));
        ctx.lineTo(mapX(wall.x2), mapY(wall.y2));
        ctx.stroke();
      }

      for (const opening of result.preview.openings) {
        ctx.beginPath();
        ctx.strokeStyle = opening.type === "door" ? "#D7782D" : "#A146B7";
        ctx.lineWidth = 2.2;
        ctx.moveTo(mapX(opening.x1), mapY(opening.y1));
        ctx.lineTo(mapX(opening.x2), mapY(opening.y2));
        ctx.stroke();
      }
    }

    if (points.length > 0) {
      const p0 = points[0];
      drawCross(ctx, mapX(p0.x), mapY(p0.y), "#C93636");
    }

    if (points.length > 1) {
      const p0 = points[0];
      const p1 = points[1];
      ctx.beginPath();
      ctx.strokeStyle = "#C93636";
      ctx.lineWidth = 1.5;
      ctx.moveTo(mapX(p0.x), mapY(p0.y));
      ctx.lineTo(mapX(p1.x), mapY(p1.y));
      ctx.stroke();
      drawCross(ctx, mapX(p1.x), mapY(p1.y), "#C93636");
    }
  }, [imageEl, points, result]);

  const handleCanvasClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const img = imageEl;
    if (!canvas || !img) return;

    const rect = canvas.getBoundingClientRect();
    const sx = img.naturalWidth / rect.width;
    const sy = img.naturalHeight / rect.height;
    const x = (event.clientX - rect.left) * sx;
    const y = (event.clientY - rect.top) * sy;

    setPoints((prev) => (prev.length < 2 ? [...prev, { x, y }] : [{ x, y }]));
  };

  const runDetection = async () => {
    const img = imageEl;
    if (!img || !metersPerPixel) return;

    setIsDetecting(true);
    setJsonError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Canvas context unavailable.");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      const detected = importPlanFromRaster({
        imageData,
        metersPerPixel,
        source: `Raster inference from ${imagePath}`,
      });

      setResult(detected);
      setJsonText(JSON.stringify(detected.plan, null, 2));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error desconocido";
      setJsonError(message);
    } finally {
      setIsDetecting(false);
    }
  };

  const applyDetected = () => {
    if (!result) return;
    onApplyPlan(result.plan);
  };

  const applyJsonPlan = () => {
    try {
      const parsed = JSON.parse(jsonText) as PlanSchema;
      if (!parsed || !Array.isArray(parsed.levels) || !Array.isArray(parsed.walls) || !Array.isArray(parsed.openings)) {
        setJsonError("JSON no tiene la estructura PlanSchema esperada.");
        return;
      }
      const report = validatePlan(parsed);
      setJsonError(null);
      setResult((prev) =>
        prev
          ? {
              ...prev,
              plan: parsed,
              report,
            }
          : null
      );
      onApplyPlan(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : "JSON inválido";
      setJsonError(message);
    }
  };

  const errorCount = result?.report.issues.filter((issue) => issue.severity === "error").length ?? 0;
  const warningCount = result?.report.issues.filter((issue) => issue.severity === "warning").length ?? 0;

  return (
    <Panel>
      <Label>Importador Raster Inicial</Label>
      <Title>Imagen -&gt; Muros/Aberturas Candidatas</Title>

      <Input
        value={imagePath}
        onChange={(event) => setImagePath(event.target.value)}
        placeholder="/planta.png o URL"
      />

      <CanvasWrap>
        <Canvas ref={canvasRef} onClick={handleCanvasClick} />
      </CanvasWrap>

      <Small>
        1) Haz clic en 2 puntos con distancia conocida del plano.
        <br />
        2) Ingresa metros reales.
        <br />
        3) Ejecuta detección y ajusta si hace falta.
      </Small>

      <Row>
        <NumberInput
          type="number"
          step="0.01"
          min="0"
          value={knownDistanceM}
          onChange={(event) => setKnownDistanceM(event.target.value)}
        />
        <Button onClick={() => setPoints([])}>Reset puntos</Button>
      </Row>

      <Status>
        {metersPerPixel
          ? `Escala: ${metersPerPixel.toFixed(6)} m/px`
          : "Escala no definida"}
      </Status>

      {imageError && <Status $warn>{imageError}</Status>}

      <ButtonRow>
        <PrimaryButton onClick={runDetection} disabled={!metersPerPixel || !imageEl || isDetecting}>
          {isDetecting ? "Detectando..." : "Detectar candidatos"}
        </PrimaryButton>
        <Button onClick={applyDetected} disabled={!result}>
          Usar en 3D
        </Button>
      </ButtonRow>

      {result && (
        <Status $ok={result.report.isValid} $warn={!result.report.isValid}>
          {result.report.isValid
            ? `Validado: 0 errores${warningCount ? ` · ${warningCount} warnings` : ""}`
            : `Detectado: ${errorCount} errores · ${warningCount} warnings`}
        </Status>
      )}

      <Label>Ajuste manual (JSON)</Label>
      <TextArea
        value={jsonText}
        onChange={(event) => setJsonText(event.target.value)}
        placeholder="Aquí aparecerá el PlanSchema detectado..."
      />
      <ButtonRow>
        <Button onClick={applyJsonPlan} disabled={!jsonText.trim()}>
          Aplicar JSON
        </Button>
      </ButtonRow>

      {jsonError && <Status $warn>{jsonError}</Status>}
    </Panel>
  );
}
