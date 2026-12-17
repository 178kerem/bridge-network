"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlignStartVertical,
  Download,
  Eraser,
  Eye,
  Grid3X3,
  GripVertical,
  Highlighter,
  Minus,
  Pen,
  Plus,
  Radio,
  RotateCcw,
  Sigma,
  Trash2,
  X,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import { MathText } from "./MathText";
import { t } from "@/lib/i18n";
import { autoWrapTurkishLatex } from "@/lib/latexHelper";
import type {
  BoardGridType,
  BoardSnapshot,
  BoardStroke,
  BoardToolType,
} from "@/lib/liveSync";

interface MathWhiteboardProps {
  snapshot: BoardSnapshot;
  onSnapshotChange: (next: BoardSnapshot) => void;
  canEdit: boolean;
  authorCode: string;
  isLiveSynced: boolean;
  expanded?: boolean;
}

const COLORS = [
  { name: "Ink", value: "#0f172a" },
  { name: "Teal", value: "#0f766e" },
  { name: "Blue", value: "#1d4ed8" },
  { name: "Crimson", value: "#be123c" },
  { name: "Amber", value: "#d97706" },
];

const QUICK_LATEX = [
  { label: "Türkçe + Denklem", expr: "x = 2 yazarsak P(2) = 5 bulunur" },
  { label: "Polinom Bölme", expr: "P(x) = (x - 2)(x + 1)\\cdot Q(x) + ax + b" },
  { label: "Diskriminant", expr: "\\Delta = b^2 - 4ac" },
  { label: "Kök Formülü", expr: "x_{1,2} = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}" },
  { label: "Bileşke", expr: "(f \\circ g)(x) = f\\big(g(x)\\big)" },
  { label: "Tepe Noktası", expr: "T(r, k) = \\left(-\\frac{b}{2a},\\; f(r)\\right)" },
];

const GRAPH_PRESETS = [
  { label: "y = x² - 4x + 3", a: 1, b: -4, c: 3, color: "#0f766e" },
  { label: "y = -0.5x² + 2x + 1", a: -0.5, b: 2, c: 1, color: "#be123c" },
  { label: "y = 2x - 1", a: 0, b: 2, c: -1, color: "#1d4ed8" },
];

export const INITIAL_BOARD_SNAPSHOT: BoardSnapshot = {
  gridType: "cartesian",
  strokes: [],
  curves: [
    { id: 1, a: 1, b: -4, c: 3, color: "#0f766e", label: "y = x² - 4x + 3" },
  ],
  equations: [
    { id: 1, latex: "P(x) = (x - 2)(x + 1)\\cdot Q(x) + ax + b", x: 18, y: 16 },
    { id: 2, latex: "f(x) = x^2 - 4x + 3 \\implies T(2, -1)", x: 18, y: 74 },
  ],
};

export function MathWhiteboard({
  snapshot,
  onSnapshotChange,
  canEdit,
  authorCode,
  isLiveSynced,
  expanded = false,
}: MathWhiteboardProps) {
  const { lang } = useAppContext();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [tool, setTool] = useState<BoardToolType>("pen");
  const [color, setColor] = useState("#0f172a");
  const [size, setSize] = useState(3);
  const [isDrawing, setIsDrawing] = useState(false);
  const currentStrokeRef = useRef<BoardStroke | null>(null);

  // Draggable LaTeX overlay tracking
  const [draggingEqId, setDraggingEqId] = useState<number | null>(null);
  const dragOffsetRef = useRef({ dx: 0, dy: 0 });

  const [coefA, setCoefA] = useState("1");
  const [coefB, setCoefB] = useState("-4");
  const [coefC, setCoefC] = useState("3");
  const [latexInput, setLatexInput] = useState("x = 2 yazarsak P(2) = 5 bulunur");
  const latexPreview = autoWrapTurkishLatex(latexInput.trim());

  const STEP = 28;
  const { gridType, strokes, curves, equations } = snapshot;

  const drawGrid = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    mode: BoardGridType
  ) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    if (mode === "blank") return;

    ctx.save();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;

    for (let x = 0; x <= width; x += STEP) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += STEP) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    if (mode === "cartesian") {
      const cx = Math.round(width / 2 / STEP) * STEP;
      const cy = Math.round(height / 2 / STEP) * STEP;

      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(12, cy);
      ctx.lineTo(width - 12, cy);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, 12);
      ctx.lineTo(cx, height - 12);
      ctx.stroke();

      ctx.fillStyle = "#334155";
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.fillText("x", width - 22, cy - 8);
      ctx.fillText("y", cx + 10, 22);
      ctx.fillText("0", cx + 6, cy + 14);

      ctx.font = "10px ui-monospace, monospace";
      ctx.fillStyle = "#64748b";
      for (let i = -16; i <= 16; i++) {
        if (i === 0) continue;
        const tx = cx + i * STEP;
        if (tx > 24 && tx < width - 24) {
          ctx.beginPath();
          ctx.moveTo(tx, cy - 4);
          ctx.lineTo(tx, cy + 4);
          ctx.stroke();
          if (i % 2 === 0) ctx.fillText(String(i), tx - 4, cy + 16);
        }
        const ty = cy - i * STEP;
        if (ty > 24 && ty < height - 24) {
          ctx.beginPath();
          ctx.moveTo(cx - 4, ty);
          ctx.lineTo(cx + 4, ty);
          ctx.stroke();
          if (i % 2 === 0) ctx.fillText(String(i), cx + 8, ty + 3);
        }
      }
    }
    ctx.restore();
  };

  const renderPlottedCurves = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => {
    if (gridType !== "cartesian" || curves.length === 0) return;
    const cx = Math.round(width / 2 / STEP) * STEP;
    const cy = Math.round(height / 2 / STEP) * STEP;

    ctx.save();
    for (const curve of curves) {
      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      let started = false;
      for (let px = 12; px <= width - 12; px += 2) {
        const x = (px - cx) / STEP;
        const y = curve.a * x * x + curve.b * x + curve.c;
        const py = cy - y * STEP;
        if (py >= -60 && py <= height + 60) {
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        } else {
          started = false;
        }
      }
      ctx.stroke();

      if (Math.abs(curve.a) > 0.0001) {
        const vx = -curve.b / (2 * curve.a);
        const vy = curve.a * vx * vx + curve.b * vx + curve.c;
        const vpx = cx + vx * STEP;
        const vpy = cy - vy * STEP;
        if (vpx > 16 && vpx < width - 16 && vpy > 16 && vpy < height - 16) {
          ctx.fillStyle = curve.color;
          ctx.beginPath();
          ctx.arc(vpx, vpy, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = "bold 11px ui-monospace, monospace";
          ctx.fillText(
            `T(${Number(vx.toFixed(1))}, ${Number(vy.toFixed(1))})`,
            vpx + 8,
            vpy + 14
          );
        }
      }
    }
    ctx.restore();
  };

  const renderStroke = (ctx: CanvasRenderingContext2D, stroke: BoardStroke) => {
    if (stroke.points.length < 1) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (stroke.tool === "eraser") {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = stroke.size * 5;
    } else if (stroke.tool === "highlighter") {
      ctx.strokeStyle = stroke.color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = stroke.size * 4;
    } else {
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
    }

    ctx.beginPath();
    if (stroke.tool === "line" && stroke.points.length >= 2) {
      const first = stroke.points[0];
      const last = stroke.points[stroke.points.length - 1];
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
    } else {
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
    }
    ctx.stroke();
    ctx.restore();
  };

  const redrawAll = (strokeList: BoardStroke[], activeStroke?: BoardStroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    drawGrid(ctx, canvas.width, canvas.height, gridType);
    renderPlottedCurves(ctx, canvas.width, canvas.height);
    for (const s of strokeList) {
      renderStroke(ctx, s);
    }
    if (activeStroke) {
      renderStroke(ctx, activeStroke);
    }
  };

  useEffect(() => {
    redrawAll(strokes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokes, gridType, curves]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canEdit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getPointerPos(e);
    const nextStroke: BoardStroke = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool,
      color,
      size,
      points: [pos],
      authorCode,
    };
    currentStrokeRef.current = nextStroke;
    setIsDrawing(true);
    redrawAll(strokes, nextStroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canEdit || !isDrawing || !currentStrokeRef.current) return;
    const pos = getPointerPos(e);
    if (currentStrokeRef.current.tool === "line") {
      currentStrokeRef.current.points = [
        currentStrokeRef.current.points[0],
        pos,
      ];
    } else {
      currentStrokeRef.current.points.push(pos);
    }
    redrawAll(strokes, currentStrokeRef.current);
  };

  const handlePointerUp = () => {
    if (!canEdit || !isDrawing || !currentStrokeRef.current) return;
    const finalized = currentStrokeRef.current;
    currentStrokeRef.current = null;
    setIsDrawing(false);
    onSnapshotChange({
      ...snapshot,
      strokes: [...strokes, finalized],
    });
  };

  // Drag handlers for LaTeX formula overlays (prevents overlap & overflow)
  const handleEqPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    eqId: number,
    eqX: number,
    eqY: number
  ) => {
    if (!canEdit) return;
    e.stopPropagation();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    dragOffsetRef.current = {
      dx: e.clientX - rect.left - eqX,
      dy: e.clientY - rect.top - eqY,
    };
    setDraggingEqId(eqId);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleEqPointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
    eqId: number
  ) => {
    if (!canEdit || draggingEqId !== eqId) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const clampedX = Math.max(
      8,
      Math.min(rect.width - 140, e.clientX - rect.left - dragOffsetRef.current.dx)
    );
    const clampedY = Math.max(
      8,
      Math.min(rect.height - 48, e.clientY - rect.top - dragOffsetRef.current.dy)
    );
    onSnapshotChange({
      ...snapshot,
      equations: equations.map((item) =>
        item.id === eqId
          ? { ...item, x: Math.round(clampedX), y: Math.round(clampedY) }
          : item
      ),
    });
  };

  const handleEqPointerUp = () => {
    setDraggingEqId(null);
  };

  const handleAutoAlignEquations = () => {
    if (!canEdit || equations.length === 0) return;
    onSnapshotChange({
      ...snapshot,
      equations: equations.map((eq, idx) => ({
        ...eq,
        x: 16,
        y: 16 + idx * 58,
      })),
    });
  };

  const handlePlotCurve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const a = Number(coefA) || 0;
    const b = Number(coefB) || 0;
    const c = Number(coefC) || 0;
    const label = `y = ${a !== 0 ? `${a}x² ` : ""}${b >= 0 ? `+ ${b}x ` : `- ${Math.abs(b)}x `}${
      c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`
    }`.replace("= + ", "= ");
    onSnapshotChange({
      ...snapshot,
      gridType: "cartesian",
      curves: [...curves.slice(-2), { id: Date.now(), a, b, c, color, label }],
    });
  };

  const handleAddEquation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const trimmed = latexInput.trim();
    if (!trimmed) return;
    const { formatted } = autoWrapTurkishLatex(trimmed);
    const nextY = 16 + ((equations.length * 58) % 290);
    onSnapshotChange({
      ...snapshot,
      equations: [
        ...equations,
        {
          id: Date.now(),
          latex: formatted,
          x: 16,
          y: nextY,
        },
      ],
    });
    setLatexInput("");
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `kopru-agi-whiteboard-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="wf-card flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {!canEdit ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-bold text-amber-950">
              <Eye className="h-3.5 w-3.5" />
              {t(
                lang,
                "İzleme Modu (Mentor çizim izni verdiğinde çizebilirsin)",
                "View-Only Mode (Tutor can unlock student drawing)"
              )}
            </span>
          ) : (
            <>
              {[
                { id: "pen" as const, icon: Pen, label: t(lang, "Kalem", "Pen") },
                { id: "highlighter" as const, icon: Highlighter, label: t(lang, "Vurgu", "Highlight") },
                { id: "line" as const, icon: Minus, label: t(lang, "Doğru", "Line") },
                { id: "eraser" as const, icon: Eraser, label: t(lang, "Silgi", "Eraser") },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTool(item.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      tool === item.id
                        ? "bg-slate-900 text-white shadow-xs"
                        : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                );
              })}

              <div className="mx-1 h-5 w-px bg-slate-300" />

              <div className="flex items-center gap-1">
                {COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    aria-label={c.name}
                    onClick={() => setColor(c.value)}
                    style={{ backgroundColor: c.value }}
                    className={`h-5 w-5 rounded-full border-2 transition-transform ${
                      color === c.value ? "scale-110 border-slate-900 ring-2 ring-slate-300" : "border-white"
                    }`}
                  />
                ))}
              </div>

              <div className="mx-1 h-5 w-px bg-slate-300 hidden sm:block" />

              <input
                type="range"
                min={2}
                max={8}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                title="Stroke width"
                className="w-14 accent-teal-700"
              />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isLiveSynced && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-900 border border-emerald-300">
              <Radio className="h-3 w-3 animate-pulse text-emerald-700" />
              LIVE
            </span>
          )}

          {canEdit && (
            <>
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                <Grid3X3 className="mx-1.5 h-3.5 w-3.5 text-slate-500 hidden sm:block" />
                {(
                  [
                    ["cartesian", t(lang, "Koordinat", "Cartesian")],
                    ["square", t(lang, "Kareli", "Grid")],
                    ["blank", t(lang, "Boş", "Blank")],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSnapshotChange({ ...snapshot, gridType: mode })}
                    className={`rounded-md px-2 py-1 ${
                      gridType === mode
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {equations.length > 0 && (
                <button
                  type="button"
                  onClick={handleAutoAlignEquations}
                  title={t(lang, "Denklemleri Düzenli Hizala", "Auto-Align Equations")}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-teal-50 hover:text-teal-800"
                >
                  <AlignStartVertical className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onSnapshotChange({ ...snapshot, strokes: strokes.slice(0, -1) })
                }
                disabled={strokes.length === 0}
                title={t(lang, "Geri Al", "Undo")}
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onSnapshotChange({
                    ...snapshot,
                    strokes: [],
                    equations: [],
                    curves: [],
                  })
                }
                title={t(lang, "Tahtayı Temizle", "Clear Board")}
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Download className="h-3.5 w-3.5" />
            PNG
          </button>
        </div>
      </div>

      {/* Live Function / Parabola Graph Plotter Bar */}
      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-teal-50/40 px-3 py-2 text-xs">
          <form onSubmit={handlePlotCurve} className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 font-bold text-teal-900">
              <Activity className="h-3.5 w-3.5" />
              {t(lang, "Canlı Grafik:", "Plot:")}
            </span>
            <span className="font-mono text-slate-700">y =</span>
            <input
              type="number"
              step="0.5"
              value={coefA}
              onChange={(e) => setCoefA(e.target.value)}
              className="w-12 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center font-mono text-xs"
            />
            <span className="font-mono text-slate-700">x² +</span>
            <input
              type="number"
              step="0.5"
              value={coefB}
              onChange={(e) => setCoefB(e.target.value)}
              className="w-12 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center font-mono text-xs"
            />
            <span className="font-mono text-slate-700">x +</span>
            <input
              type="number"
              step="0.5"
              value={coefC}
              onChange={(e) => setCoefC(e.target.value)}
              className="w-12 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center font-mono text-xs"
            />
            <button
              type="submit"
              className="rounded-md bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-teal-800"
            >
              {t(lang, "Çiz", "Plot")}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1">
            {GRAPH_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  onSnapshotChange({
                    ...snapshot,
                    gridType: "cartesian",
                    curves: [{ id: Date.now(), ...preset }],
                  })
                }
                className="rounded border border-teal-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-900 hover:bg-teal-100"
              >
                {preset.label}
              </button>
            ))}
            {curves.length > 0 && (
              <button
                type="button"
                onClick={() => onSnapshotChange({ ...snapshot, curves: [] })}
                className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] text-slate-500 hover:text-rose-700"
              >
                {t(lang, "Sil", "Clear")}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Interactive Canvas Stage */}
      <div ref={stageRef} className="relative w-full overflow-hidden bg-white">
        <span className="wf-only absolute right-3 top-3 z-10 rounded border border-slate-900 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-900">
          REAL-TIME COLLABORATIVE MATH WHITEBOARD (100% AD-FREE)
        </span>

        <canvas
          ref={canvasRef}
          width={960}
          height={520}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`block w-full touch-none ${
            expanded ? "h-[460px] md:h-[560px]" : "h-[380px] sm:h-[430px] md:h-[470px]"
          } ${canEdit ? "cursor-crosshair" : "cursor-default"}`}
        />

        {/* Draggable, Cleanly Spaced LaTeX Equation Cards */}
        {equations.map((eq) => (
          <div
            key={eq.id}
            style={{ left: eq.x, top: eq.y }}
            onPointerDown={(e) => handleEqPointerDown(e, eq.id, eq.x, eq.y)}
            onPointerMove={(e) => handleEqPointerMove(e, eq.id)}
            onPointerUp={handleEqPointerUp}
            className={`group absolute z-10 flex max-w-[calc(100%-24px)] items-center gap-2 rounded-xl border bg-white/95 px-3 py-1.5 text-sm shadow-sm backdrop-blur-xs transition-shadow ${
              draggingEqId === eq.id
                ? "border-teal-600 shadow-md ring-2 ring-teal-200 cursor-grabbing"
                : canEdit
                ? "border-teal-300/90 hover:border-teal-500 cursor-grab"
                : "border-teal-200"
            }`}
          >
            {canEdit && (
              <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-teal-700" />
            )}
            <div className="overflow-x-auto py-0.5">
              <MathText text={`$${eq.latex}$`} />
            </div>
            {canEdit && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() =>
                  onSnapshotChange({
                    ...snapshot,
                    equations: equations.filter((item) => item.id !== eq.id),
                  })
                }
                className="shrink-0 rounded-md p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                title="Remove equation"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Bottom LaTeX Formula Insertion Bar + Live KaTeX Preview */}
      {canEdit && (
        <div className="border-t border-slate-200 bg-slate-50 p-3 space-y-2.5">
          <form onSubmit={handleAddEquation} className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Sigma className="h-4 w-4 text-teal-700" />
              <span>{t(lang, "LaTeX Denklem:", "LaTeX Equation:")}</span>
            </div>
            <input
              type="text"
              value={latexInput}
              onChange={(e) => setLatexInput(e.target.value)}
              placeholder="e.g. f(x) = x^2 - 4x + 3"
              className="min-w-[170px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-teal-600 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              {t(lang, "Tahtaya Ekle", "Pin")}
            </button>
          </form>

          {latexInput.trim() && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200/80 bg-white px-3 py-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[10px] uppercase tracking-wide text-teal-800">
                  {t(lang, "Canlı Önizleme:", "Live Preview:")}
                </span>
                <MathText text={`$${latexPreview.formatted}$`} />
              </div>
              {latexPreview.autoWrapped && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800 border border-emerald-200">
                  ✓ {t(lang, "Otomatik \\text{} aktif", "Auto \\text{} active")}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500">
              {t(lang, "Hızlı şablon:", "Quick:")}
            </span>
            {QUICK_LATEX.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setLatexInput(item.expr)}
                className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-teal-500 hover:text-teal-800"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
