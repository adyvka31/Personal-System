import { useRef, useState, useEffect, useCallback } from "react";
import { getStroke } from "perfect-freehand";
import { jsPDF } from "jspdf";
import { db } from "../firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { notifySuccess, notifyDelete, notifyWarning, notifyError } from "../utils/notification";
import { askConfirm } from "../utils/confirmDialog";
import ClaySelect from "../components/ClaySelect";

import templateKiri1Img from "../assets/template-kertas-kiri1.png";
import templateKanan1Img from "../assets/template-kertas-kanan1.png";

const PAPER_SIZES = {
  A3: { label: "A3 (29.7 × 42.0 cm)", w: 29.7, h: 42.0 },
  A4: { label: "A4 (21.0 × 29.7 cm)", w: 21.0, h: 29.7 },
  A5: { label: "A5 (14.8 × 21.0 cm)", w: 14.8, h: 21.0 },
  B4: { label: "B4 (25.0 × 35.3 cm)", w: 25.0, h: 35.3 },
  B5: { label: "B5 (17.6 × 25.0 cm)", w: 17.6, h: 25.0 },
  F4: { label: "F4 / Folio (21.5 × 33.0 cm)", w: 21.5, h: 33.0 },
  Letter: { label: "Letter (21.6 × 27.9 cm)", w: 21.59, h: 27.94 },
  Legal: { label: "Legal (21.6 × 35.6 cm)", w: 21.59, h: 35.56 },
};

const CM_TO_PX = 59.055;
const BASE_DISPLAY_SCALE = 0.5;

const DEFAULT_MARGIN = {
  showMargin: false,
  marginColor: "#4b5563",
  marginVals: { left: 4.0, top: 4.0, right: 3.0, bottom: 3.0 },
  gridCm: 0,
};

// =========================================================================
// ALGORITMA GEOMETRI & SERAT KANVAS
// =========================================================================
function buildFiberPath(pts, roughness = 0.5, multiplier = 1.0) {
  if (!pts || pts.length < 2) return null;
  const len = pts.length;
  const d = [];
  for (let i = 0; i < len; i++) {
    const [x, y] = pts[i];
    const angle = x * 0.08 + y * 0.08 + i * 0.25;
    const wave =
      (Math.sin(angle * 2.8) * 0.55 +
        Math.cos(angle * 5.9) * 0.35 +
        Math.sin(x * 0.6 + y * 0.6) * 0.15) *
      (roughness * multiplier);
    const next = pts[(i + 1) % len];
    const prev = pts[(i - 1 + len) % len];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const l = Math.hypot(dx, dy) || 1;
    const px = x + (-dy / l) * wave;
    const py = y + (dx / l) * wave;
    if (i === 0) d.push(`M ${px} ${py}`);
    else d.push(`L ${px} ${py}`);
  }
  d.push("Z");
  return new Path2D(d.join(" "));
}

function sampleEdge(x1, y1, x2, y2, step = 10) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const count = Math.max(1, Math.floor(dist / step));
  const res = [];
  for (let i = 0; i < count; i++) {
    const t = i / count;
    res.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 0.5]);
  }
  return res;
}

function createStrokePaths(points, size, roughness) {
  const strokePoints = getStroke(points, {
    size,
    thinning: 0.42,
    smoothing: 0.52,
    streamline: 0.36,
    simulatePressure: true,
  });
  return {
    core: buildFiberPath(strokePoints, roughness, 0.45),
    bleed:
      roughness > 0.05 ? buildFiberPath(strokePoints, roughness, 1.45) : null,
  };
}

function createLinePaths(p1, p2, strokeSize, roughness) {
  const rawPts = sampleEdge(p1.x, p1.y, p2.x, p2.y, 10);
  rawPts.push([p2.x, p2.y, 0.5]);
  const strokePoints = getStroke(rawPts, {
    size: strokeSize,
    thinning: 0,
    smoothing: 0.2,
    streamline: 0,
    simulatePressure: false,
  });
  return {
    core: buildFiberPath(strokePoints, roughness, 0.45),
    bleed:
      roughness > 0.05 ? buildFiberPath(strokePoints, roughness, 1.45) : null,
  };
}

function createShapePaths(
  shapeType,
  startX,
  startY,
  endX,
  endY,
  strokeMm,
  roughness,
) {
  const strokeSize = Math.max(1, strokeMm * 5.9);
  const minX = Math.min(startX, endX);
  const minY = Math.min(startY, endY);
  const maxX = Math.max(startX, endX);
  const maxY = Math.max(startY, endY);
  const width = maxX - minX;
  const height = maxY - minY;
  if (width < 3 && height < 3) return null;
  let rawPts = [];

  if (shapeType === "rectangle") {
    rawPts = [
      ...sampleEdge(minX, minY, maxX, minY),
      ...sampleEdge(maxX, minY, maxX, maxY),
      ...sampleEdge(maxX, maxY, minX, maxY),
      ...sampleEdge(minX, maxY, minX, minY),
    ];
    if (rawPts.length >= 2) rawPts.push(rawPts[0], rawPts[1]);
  } else if (shapeType === "ellipse") {
    const rx = width / 2;
    const ry = height / 2;
    const cx = minX + rx;
    const cy = minY + ry;
    const steps = Math.max(28, Math.floor(((rx + ry) * Math.PI) / 8));
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * Math.PI * 2;
      rawPts.push([cx + rx * Math.cos(th), cy + ry * Math.sin(th), 0.5]);
    }
    if (rawPts.length >= 2) rawPts.push(rawPts[1], rawPts[2]);
  } else if (shapeType === "triangle") {
    const pTop = [minX + width / 2, minY];
    const pRight = [maxX, maxY];
    const pLeft = [minX, maxY];
    rawPts = [
      ...sampleEdge(pTop[0], pTop[1], pRight[0], pRight[1]),
      ...sampleEdge(pRight[0], pRight[1], pLeft[0], pLeft[1]),
      ...sampleEdge(pLeft[0], pLeft[1], pTop[0], pTop[1]),
    ];
    if (rawPts.length >= 2) rawPts.push(rawPts[0], rawPts[1]);
  } else if (shapeType === "diamond") {
    const pT = [minX + width / 2, minY];
    const pR = [maxX, minY + height / 2];
    const pB = [minX + width / 2, maxY];
    const pL = [minX, minY + height / 2];
    rawPts = [
      ...sampleEdge(pT[0], pT[1], pR[0], pR[1]),
      ...sampleEdge(pR[0], pR[1], pB[0], pB[1]),
      ...sampleEdge(pB[0], pB[1], pL[0], pL[1]),
      ...sampleEdge(pL[0], pL[1], pT[0], pT[1]),
    ];
    if (rawPts.length >= 2) rawPts.push(rawPts[0], rawPts[1]);
  } else if (shapeType === "star") {
    const spikes = 5;
    const outerRadius = Math.min(width, height) / 2;
    const innerRadius = outerRadius / 2.2;
    const cx = minX + width / 2;
    const cy = minY + height / 2;
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    const starVerts = [];
    for (let i = 0; i < spikes; i++) {
      starVerts.push([
        cx + Math.cos(rot) * outerRadius,
        cy + Math.sin(rot) * outerRadius,
      ]);
      rot += step;
      starVerts.push([
        cx + Math.cos(rot) * innerRadius,
        cy + Math.sin(rot) * innerRadius,
      ]);
      rot += step;
    }
    for (let i = 0; i < starVerts.length; i++) {
      const nextVert = starVerts[(i + 1) % starVerts.length];
      rawPts.push(
        ...sampleEdge(
          starVerts[i][0],
          starVerts[i][1],
          nextVert[0],
          nextVert[1],
        ),
      );
    }
    if (rawPts.length >= 2) rawPts.push(rawPts[0], rawPts[1]);
  }

  const strokePoints = getStroke(rawPts, {
    size: strokeSize,
    thinning: 0,
    smoothing: 0.15,
    streamline: 0,
    simulatePressure: false,
    last: true,
  });
  return {
    core: buildFiberPath(strokePoints, roughness, 0.45),
    bleed:
      roughness > 0.05 ? buildFiberPath(strokePoints, roughness, 1.45) : null,
  };
}

function renderTexturedMargin(ctx, margin, color) {
  const marginPath = new Path2D();
  marginPath.rect(
    margin.left,
    margin.top,
    margin.right - margin.left,
    margin.bottom - margin.top,
  );
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.2;
  ctx.stroke(marginPath);
  ctx.lineWidth = 1.0;
  ctx.globalAlpha = 0.85;
  ctx.stroke(marginPath);
  ctx.restore();
}

function renderCenterSpineCrease(ctx, isLeft, isRight, w, h) {
  ctx.save();
  if (isLeft) {
    const grad = ctx.createLinearGradient(w - 28, 0, w, 0);
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(0.7, "rgba(45, 35, 25, 0.03)");
    grad.addColorStop(1, "rgba(35, 25, 15, 0.08)");
    ctx.fillStyle = grad;
    ctx.fillRect(w - 28, 0, 28, h);
    ctx.strokeStyle = "rgba(70, 55, 40, 0.28)";
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(w - 0.5, 0);
    ctx.lineTo(w - 0.5, h);
    ctx.stroke();
  } else if (isRight) {
    const grad = ctx.createLinearGradient(0, 0, 28, 0);
    grad.addColorStop(0, "rgba(35, 25, 15, 0.08)");
    grad.addColorStop(0.3, "rgba(45, 35, 25, 0.03)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 28, h);
    ctx.strokeStyle = "rgba(70, 55, 40, 0.28)";
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(0.5, 0);
    ctx.lineTo(0.5, h);
    ctx.stroke();
  }
  ctx.restore();
}

function calculateWrappedLines(ctx, text, fontSize, maxWidth, letterSpacing) {
  ctx.save();
  ctx.font = `${fontSize}px 'Patrick Hand', 'Caveat', 'Segoe Print', cursive, sans-serif`;
  const paragraphs = (text || "").split("\n");
  const lines = [];
  const measureStr = (str) =>
    ctx.measureText(str).width + Math.max(0, str.length - 1) * letterSpacing;
  const safeMaxWidth = maxWidth + 4;

  paragraphs.forEach((p) => {
    if (p === "") {
      lines.push({ text: "", width: 0 });
      return;
    }
    const words = p.split(" ");
    let currentLine = "";
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const testLine = currentLine ? `${currentLine} ${w}` : w;
      const testWidth = measureStr(testLine);
      if (testWidth > safeMaxWidth && currentLine !== "") {
        lines.push({ text: currentLine, width: measureStr(currentLine) });
        currentLine = w;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine)
      lines.push({ text: currentLine, width: measureStr(currentLine) });
  });
  ctx.restore();
  return lines;
}

function drawBoundingBox(ctx, bounds) {
  if (!bounds) return;
  ctx.save();
  ctx.strokeStyle = "#b292e3";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(
    bounds.minX,
    bounds.minY,
    bounds.maxX - bounds.minX,
    bounds.maxY - bounds.minY,
  );
  ctx.restore();
}

function renderNaturalText(ctx, el) {
  ctx.save();
  ctx.font = `${el.fontSize}px 'Patrick Hand', 'Caveat', 'Segoe Print', cursive, sans-serif`;
  ctx.textBaseline = "alphabetic";

  const effectiveWidth = Math.max(60, el.width || 260);

  const lines = calculateWrappedLines(
    ctx,
    el.text,
    el.fontSize,
    effectiveWidth,
    el.letterSpacing || 0,
  );
  const lineHeightPx = el.fontSize * (el.lineHeight || 1.5);
  const roughness = el.roughness !== undefined ? el.roughness : 0.55;
  const messiness = el.messiness !== undefined ? el.messiness : 0.75;
  const textThickness = el.strokeWeight !== undefined ? el.strokeWeight : 0.3;

  lines.forEach((line, lineIdx) => {
    const lineY = el.y + lineIdx * lineHeightPx;
    let startX = el.x;
    if (el.textAlign === "center")
      startX = el.x + (effectiveWidth - line.width) / 2;
    else if (el.textAlign === "right")
      startX = el.x + (effectiveWidth - line.width);

    let currentX = startX;
    for (let i = 0; i < line.text.length; i++) {
      const char = line.text[i];
      const macroWave = Math.sin(i * 0.18 + lineIdx * 1.4) * (2.0 * messiness);
      const microJitter =
        (Math.sin(i * 13.7 + lineIdx * 23.3) * 1.1 + Math.cos(i * 5.3) * 0.6) *
        messiness;
      const totalJitterY = macroWave + microJitter;
      const angleJitter =
        (Math.cos(i * 17.3 + lineIdx * 7.1) * 0.055 +
          Math.sin(i * 3.7) * 0.02) *
        messiness;
      const scaleVariation = 1.0 + Math.sin(i * 29.1) * 0.05 * messiness;
      const kerningVariation = Math.sin(i * 19.9) * 0.85 * messiness;

      ctx.save();
      ctx.translate(currentX, lineY + totalJitterY);
      ctx.rotate(angleJitter);
      ctx.scale(scaleVariation, scaleVariation);

      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      const inkPressure = 0.92 + Math.sin(i * 11.3) * 0.05;
      ctx.fillStyle = el.color;
      ctx.globalAlpha = Math.min(0.98, inkPressure);
      ctx.fillText(char, 0, 0);
      ctx.restore();

      if (textThickness < 0.28) {
        const shaveAmount = (0.28 - textThickness) * 4.2;
        if (shaveAmount > 0.05) {
          ctx.save();
          ctx.globalCompositeOperation = "source-over";
          ctx.strokeStyle = "#faf8f5";
          ctx.lineWidth = shaveAmount;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.strokeText(char, 0, 0);
          ctx.restore();
        }
      } else if (textThickness > 0.28) {
        const thickenAmount = (textThickness - 0.28) * 3.2;
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.strokeStyle = el.color;
        ctx.lineWidth = thickenAmount;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.globalAlpha = 0.95;
        ctx.strokeText(char, 0, 0);
        ctx.restore();
      }

      if (roughness > 0.05) {
        const charCode = char.charCodeAt(0) || 65;
        const seed = charCode * 13 + i * 37;
        ctx.save();
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = "#faf8f5";
        ctx.lineWidth = 0.75 + roughness * 0.55;
        ctx.setLineDash([0.8, 1.2, 0.5, 1.6]);
        ctx.lineDashOffset = seed % 10;
        ctx.globalAlpha = Math.min(0.92, 0.4 + roughness * 0.5);
        ctx.strokeText(char, 0, 0);
        ctx.restore();

        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = el.color;
        ctx.globalAlpha = 0.16 * roughness;
        ctx.fillText(char, 0, 0);
        ctx.restore();
      }

      ctx.restore();
      currentX +=
        ctx.measureText(char).width +
        (el.letterSpacing || 0) +
        kerningVariation;
    }
  });

  el.bounds = {
    minX: el.x - 6,
    minY: el.y - el.fontSize - 6,
    maxX: el.x + effectiveWidth + 6,
    maxY: el.y + Math.max(1, lines.length - 1) * lineHeightPx + 14,
  };

  ctx.restore();
}

function getElementBounds(el) {
  if (el.bounds) return el.bounds;
  if (el.type === "text") {
    const lines = (el.text || " ").split("\n");
    const lh = el.fontSize * (el.lineHeight || 1.5);
    const w = el.width || 260;
    const h = Math.max(lh, lines.length * lh);
    return {
      minX: el.x - 6,
      minY: el.y - el.fontSize - 6,
      maxX: el.x + w + 6,
      maxY: el.y + h + 12,
    };
  }
  if (el.type === "image") {
    return {
      minX: el.x,
      minY: el.y,
      maxX: el.x + (el.width || 120),
      maxY: el.y + (el.height || 120),
    };
  }
  if ((el.type === "line" || el.type === "shape") && el.start && el.end) {
    const padding = Math.max(14, (el.size || el.strokeMm * 5.9 || 1) + 8);
    return {
      minX: Math.min(el.start.x, el.end.x) - padding,
      minY: Math.min(el.start.y, el.end.y) - padding,
      maxX: Math.max(el.start.x, el.end.x) + padding,
      maxY: Math.max(el.start.y, el.end.y) + padding,
    };
  }
  if (el.type === "stroke" && el.points?.length) {
    const padding = Math.max(14, (el.size || 1) + 8);
    const xs = el.points.map(([x]) => x);
    const ys = el.points.map(([, y]) => y);
    return {
      minX: Math.min(...xs) - padding,
      minY: Math.min(...ys) - padding,
      maxX: Math.max(...xs) + padding,
      maxY: Math.max(...ys) + padding,
    };
  }
  return null;
}

function hitTest(el, x, y) {
  const bounds = getElementBounds(el);
  if (!bounds) return false;
  const p = 14;
  return (
    x >= bounds.minX - p &&
    x <= bounds.maxX + p &&
    y >= bounds.minY - p &&
    y <= bounds.maxY + p
  );
}

function getShapeIcon(s) {
  switch (s) {
    case "rectangle":
      return "▭";
    case "ellipse":
      return "◯";
    case "arrow":
      return "➔";
    case "triangle":
      return "△";
    case "diamond":
      return "◇";
    case "star":
      return "★";
    default:
      return "▭";
  }
}

function snapToPhysicalRuler(pointX, pointY, rulerConfig, showPhysicalRuler) {
  if (!showPhysicalRuler || !rulerConfig)
    return { x: pointX, y: pointY, snapped: false };
  const rad = (rulerConfig.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const lenPx = rulerConfig.lengthCm * CM_TO_PX;
  const p1 = { x: rulerConfig.x, y: rulerConfig.y };
  const p2 = { x: rulerConfig.x + lenPx * cos, y: rulerConfig.y + lenPx * sin };
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return { x: pointX, y: pointY, snapped: false };
  const u = ((pointX - p1.x) * dx + (pointY - p1.y) * dy) / lenSq;
  if (u >= -0.05 && u <= 1.05) {
    const projX = p1.x + u * dx;
    const projY = p1.y + u * dy;
    const dist = Math.hypot(pointX - projX, pointY - projY);
    if (dist < 32) {
      const clampedU = Math.max(0, Math.min(1, u));
      return {
        x: p1.x + clampedU * dx,
        y: p1.y + clampedU * dy,
        snapped: true,
      };
    }
  }
  return { x: pointX, y: pointY, snapped: false };
}

// =========================================================================
// HELPER SERIALISASI & DESERIALISASI DATA ELEMEN UNTUK FIRESTORE
// =========================================================================
function serializeElements(rawElements) {
  return rawElements.map((el) => {
    if (el.type === "stroke") {
      return {
        id: el.id,
        pageId: el.pageId,
        type: "stroke",
        pointsJson: JSON.stringify(el.points || []),
        color: el.color || "#16181f",
        size: el.size || 2.95,
        roughness: el.roughness ?? 0.55,
        bounds: el.bounds || null,
      };
    }
    if (el.type === "line") {
      return {
        id: el.id,
        pageId: el.pageId,
        type: "line",
        start: el.start,
        end: el.end,
        color: el.color || "#16181f",
        size: el.size || 2.95,
        roughness: el.roughness ?? 0.55,
        bounds: el.bounds || null,
      };
    }
    if (el.type === "shape") {
      return {
        id: el.id,
        pageId: el.pageId,
        type: "shape",
        shapeType: el.shapeType || "rectangle",
        start: el.start,
        end: el.end,
        color: el.color || "#16181f",
        strokeMm: el.strokeMm ?? 0.5,
        roughness: el.roughness ?? 0.55,
        bounds: el.bounds || null,
      };
    }
    if (el.type === "text") {
      return {
        id: el.id,
        pageId: el.pageId,
        type: "text",
        text: el.text || "",
        x: el.x,
        y: el.y,
        width: el.width || 260,
        fontSize: el.fontSize || 26,
        strokeWeight: el.strokeWeight ?? 0.3,
        color: el.color || "#16181f",
        textAlign: el.textAlign || "left",
        lineHeight: el.lineHeight || 1.5,
        letterSpacing: el.letterSpacing || 0.5,
        roughness: el.roughness ?? 0.55,
        messiness: el.messiness ?? 0.75,
        bounds: el.bounds || null,
      };
    }
    if (el.type === "image") {
      return {
        id: el.id,
        pageId: el.pageId,
        type: "image",
        x: el.x,
        y: el.y,
        width: el.width || 120,
        height: el.height || 120,
        imgSrc: el.imgSrc || el.img?.src || "",
        bounds: el.bounds || null,
      };
    }
    return el;
  });
}

function deserializeElements(savedElements, onImageLoaded) {
  if (!Array.isArray(savedElements)) return [];
  return savedElements.map((el) => {
    if (el.type === "stroke") {
      const points = el.pointsJson
        ? JSON.parse(el.pointsJson)
        : el.points || [];
      return {
        ...el,
        points,
        cachedPaths: createStrokePaths(points, el.size, el.roughness),
      };
    }
    if (el.type === "line") {
      return {
        ...el,
        cachedPaths: createLinePaths(el.start, el.end, el.size, el.roughness),
      };
    }
    if (el.type === "shape") {
      return {
        ...el,
        cachedPaths: createShapePaths(
          el.shapeType,
          el.start.x,
          el.start.y,
          el.end.x,
          el.end.y,
          el.strokeMm,
          el.roughness,
        ),
      };
    }
    if (el.type === "image") {
      const img = new Image();
      if (onImageLoaded) img.onload = onImageLoaded;
      if (el.imgSrc) img.src = el.imgSrc;
      return {
        ...el,
        img,
      };
    }
    return el;
  });
}

// =========================================================================
// KOMPONEN UTAMA LABWRITE PAGE
// =========================================================================
export default function LabWritePage({
  paperKey,
  setPaperKey,
  paperTemplate,
  setPaperTemplate,
  zoom,
  setZoom,
  panOffset,
  setPanOffset,
  elements,
  setElements,
  pagesLayout,
  setPagesLayout,
  activePageId,
  setActivePageId,
  pagesMarginMap,
  setPagesMarginMap,
  rulerConfig,
  setRulerConfig,
  showPhysicalRuler,
  setShowPhysicalRuler,
  isSidebarOpen,
  setIsSidebarOpen,
  setCloudStatus,
  saveRef,
}) {
  const workspaceRef = useRef(null);
  const workspaceCenterRef = useRef(null);
  const multiDocContainerRef = useRef(null);
  const inlineTextareaRef = useRef(null);
  const textSelectionBoxRef = useRef(null);
  const shapeMenuRef = useRef(null);
  const canvasImageInputRef = useRef(null);
  const animFrameId = useRef(null);
  const redrawCanvasRef = useRef(null);
  const rulerDOMRef = useRef(null);

  const zoomRef = useRef(zoom);
  const panOffsetRef = useRef(panOffset);
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0 });

  // Flag untuk mencegah auto-save menimpa data pada saat pertama kali dimuat
  const isInitialLoadRef = useRef(true);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    panOffsetRef.current = panOffset;
    if (workspaceCenterRef.current) {
      workspaceCenterRef.current.style.transform = `translate3d(${panOffset.x}px, ${panOffset.y}px, 0)`;
    }
  }, [panOffset]);

  const dragInfoRef = useRef({
    isDragging: false,
    elementId: null,
    sourcePageId: null,
    startCanvasX: 0,
    startCanvasY: 0,
    initialElement: null,
    dxCanvas: 0,
    dyCanvas: 0,
    currentHoveredPageId: null,
  });

  const textResizeRef = useRef({
    isResizing: false,
    elementId: null,
    startClientX: 0,
    initialWidth: 260,
  });

  const canvasRefs = useRef({});
  const activeStrokeRef = useRef(null);
  const activeLineRef = useRef(null);
  const activeShapeRef = useRef(null);
  const drawingPageIdRef = useRef(null);
  const templateImagesRef = useRef({
    kiri1: null,
    kanan1: null,
    loaded: false,
  });
  const rulerLivePosRef = useRef({
    x: rulerConfig.x,
    y: rulerConfig.y,
    angle: rulerConfig.angle,
  });

  const [isPanning, setIsPanning] = useState(false);
  const [isSpacePressed] = useState(false);

  const [tool, setTool] = useState("select");
  const [activeShape, setActiveShape] = useState("rectangle");
  const [isShapeMenuOpen, setIsShapeMenuOpen] = useState(false);

  const [strokeStartPoint, setStrokeStartPoint] = useState(null);
  const [rulerLineStart, setRulerLineStart] = useState(null);
  const [shapeStart, setShapeStart] = useState(null);

  const [shapeConfig, setShapeConfig] = useState({
    strokeMm: 0.5,
    color: "#16181f",
    roughness: 0.55,
  });
  const [penConfig, setPenConfig] = useState({
    strokeMm: 0.5,
    color: "#16181f",
    roughness: 0.55,
  });
  const [lineConfig, setLineConfig] = useState({
    strokeMm: 0.5,
    color: "#16181f",
    roughness: 0.55,
  });
  const [textConfig, setTextConfig] = useState({
    fontSize: 26,
    strokeWeight: 0.3,
    color: "#16181f",
    textAlign: "left",
    lineHeight: 1.5,
    letterSpacing: 0.5,
    roughness: 0.55,
    messiness: 0.75,
  });

  const [isDraggingRuler, setIsDraggingRuler] = useState(false);
  const [isRotatingRuler, setIsRotatingRuler] = useState(false);
  const [rulerDragOffset, setRulerDragOffset] = useState({ x: 0, y: 0 });

  const [guideLines, setGuideLines] = useState({
    horizontal: [],
    vertical: [],
  });
  const [draggingGuide, setDraggingGuide] = useState(null);
  const [tempGuidePos, setTempGuidePos] = useState(null);

  const [selectedId, setSelectedId] = useState(null);
  const [activeTextId, setActiveTextId] = useState(null);

  const paper = PAPER_SIZES[paperKey] || PAPER_SIZES.A4;
  const canvasWidth = Math.round(paper.w * CM_TO_PX);
  const canvasHeight = Math.round(paper.h * CM_TO_PX);
  const displayScale = BASE_DISPLAY_SCALE * zoom;

  const getPageMargin = useCallback(
    (pageId) => pagesMarginMap[pageId] || DEFAULT_MARGIN,
    [pagesMarginMap],
  );

  const selectedElement = elements.find((el) => el.id === selectedId);
  const activeEditingElement = elements.find((el) => el.id === activeTextId);
  const horizontalTicksCount = Math.floor(paper.w);
  const verticalTicksCount = Math.floor(paper.h);
  const currentLineColor =
    selectedElement && selectedElement.type === "line"
      ? selectedElement.color
      : lineConfig.color;
  const activePageMargin = getPageMargin(activePageId);

  // =========================================================================
  // 1. MEMUAT DATA DARI FIRESTORE SAAT APLIKASI DIBUKA (AUTO-LOAD)
  // =========================================================================
  useEffect(() => {
    async function loadDocumentFromCloud() {
      try {
        const docRef = doc(db, "labwrite_docs", "active_document");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const cloudData = docSnap.data();
          if (cloudData.paperKey && setPaperKey)
            setPaperKey(cloudData.paperKey);
          if (cloudData.paperTemplate && setPaperTemplate)
            setPaperTemplate(cloudData.paperTemplate);
          if (cloudData.pagesLayout?.length && setPagesLayout)
            setPagesLayout(cloudData.pagesLayout);
          if (cloudData.pagesMarginMap && setPagesMarginMap)
            setPagesMarginMap(cloudData.pagesMarginMap);
          if (cloudData.rulerConfig && setRulerConfig)
            setRulerConfig(cloudData.rulerConfig);
          if (cloudData.elements?.length && setElements) {
            const restoredElements = deserializeElements(
              cloudData.elements,
              () => requestAnimationFrame(() => redrawCanvasRef.current?.()),
            );
            setElements(restoredElements);
          }
        }
      } catch (err) {
        console.error("Gagal memuat dokumen dari Firestore:", err);
      } finally {
        isInitialLoadRef.current = false;
        requestAnimationFrame(() => redrawCanvasRef.current?.());
      }
    }

    loadDocumentFromCloud();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // =========================================================================
  // 2. AUTO-SAVE DEBOUNCE KE FIRESTORE SETIAP KALI KANVAS BERUBAH
  // =========================================================================
  useEffect(() => {
    if (isInitialLoadRef.current) return;

    if (setCloudStatus) setCloudStatus("saving");
    const autoSaveTimer = setTimeout(async () => {
      try {
        const docRef = doc(db, "labwrite_docs", "active_document");
        const cleanElements = serializeElements(elements);

        await setDoc(docRef, {
          paperKey,
          paperTemplate,
          pagesLayout,
          pagesMarginMap,
          rulerConfig,
          elements: cleanElements,
          updatedAt: Date.now(),
        });
        if (setCloudStatus) setCloudStatus("synced");
      } catch (err) {
        console.error("Gagal menyimpan ke Firestore:", err);
        if (setCloudStatus) setCloudStatus("error");
      }
    }, 1800);

    return () => clearTimeout(autoSaveTimer);
  }, [
    elements,
    pagesLayout,
    paperKey,
    paperTemplate,
    pagesMarginMap,
    rulerConfig,
    setCloudStatus,
  ]);

  // =========================================================================
  // 3. FUNGSI SIMPAN MANUAL (DIPANGGIL DARI HEADER VIA saveRef)
  // =========================================================================
  async function handleManualSave() {
    if (setCloudStatus) setCloudStatus("saving");
    try {
      const docRef = doc(db, "labwrite_docs", "active_document");
      const cleanElements = serializeElements(elements);

      await setDoc(docRef, {
        paperKey,
        paperTemplate,
        pagesLayout,
        pagesMarginMap,
        rulerConfig,
        elements: cleanElements,
        updatedAt: Date.now(),
      });
      if (setCloudStatus) setCloudStatus("synced");
      notifySuccess("Dokumen Tersimpan", "Dokumen berhasil tersimpan di Cloud Firestore!");
    } catch (err) {
      console.error("Gagal menyimpan:", err);
      if (setCloudStatus) setCloudStatus("error");
      notifyError("Gagal Menyimpan", "Gagal menyimpan ke Cloud Firestore.");
    }
  }

  useEffect(() => {
    if (saveRef) {
      saveRef.current = handleManualSave;
    }
  });

  // =========================================================================
  // FUNGSI AKSI UTAMA LAINNYA
  // =========================================================================
  function handleZoomIn() {
    setZoom((prev) => Math.min(3.0, +(prev + 0.08).toFixed(2)));
  }

  function handleZoomOut() {
    setZoom((prev) => Math.max(0.25, +(prev - 0.08).toFixed(2)));
  }

  function handleResetView() {
    setZoom(1.0);
    panOffsetRef.current = { x: 0, y: 0 };
    setPanOffset({ x: 0, y: 0 });
    if (workspaceCenterRef.current) {
      workspaceCenterRef.current.style.transform = "translate3d(0px, 0px, 0)";
    }
  }

  function handleUndo() {
    setElements((p) => p.slice(0, -1));
  }

  async function handleClearAll() {
    const confirmed = await askConfirm({
      title: "Bersihkan Seluruh Kanvas?",
      message: "Seluruh tulisan, diagram, dan garis di dokumen ini akan dihapus permanen.",
      confirmText: "Ya, Hapus Semua",
      variant: "danger",
    });
    if (confirmed) {
      setElements([]);
      setSelectedId(null);
      setActiveTextId(null);
      setGuideLines({ horizontal: [], vertical: [] });
      notifyDelete("Seluruh elemen di dokumen telah dihapus.", "Kanvas Dibersihkan 🗑️");
    }
  }

  function handleExportPDF() {
    setActiveTextId(null);
    setSelectedId(null);
    if (pagesLayout.length === 0) return;
    setTimeout(() => {
      let pdf = null;
      pagesLayout.forEach((row, rowIdx) => {
        const isDouble = row.pages.length === 2;
        const sheetWidthMm = (isDouble ? paper.w * 2 : paper.w) * 10;
        const sheetHeightMm = paper.h * 10;
        const orientation = sheetWidthMm > sheetHeightMm ? "l" : "p";
        if (rowIdx === 0)
          pdf = new jsPDF(orientation, "mm", [sheetWidthMm, sheetHeightMm]);
        else pdf.addPage([sheetWidthMm, sheetHeightMm], orientation);

        if (isDouble) {
          const leftCanvas = canvasRefs.current[row.pages[0].id];
          if (leftCanvas)
            pdf.addImage(
              leftCanvas.toDataURL("image/jpeg", 0.96),
              "JPEG",
              0,
              0,
              paper.w * 10,
              paper.h * 10,
            );
          const rightCanvas = canvasRefs.current[row.pages[1].id];
          if (rightCanvas)
            pdf.addImage(
              rightCanvas.toDataURL("image/jpeg", 0.96),
              "JPEG",
              paper.w * 10,
              0,
              paper.w * 10,
              paper.h * 10,
            );
        } else {
          const singleCanvas = canvasRefs.current[row.pages[0].id];
          if (singleCanvas)
            pdf.addImage(
              singleCanvas.toDataURL("image/jpeg", 0.96),
              "JPEG",
              0,
              0,
              paper.w * 10,
              paper.h * 10,
            );
        }
      });
      pdf.save(`Laporan_${paperKey}_${pagesLayout.length}_Lembar.pdf`);
    }, 50);
  }

  function handleInsertImageToCanvas(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target.result;
      const img = new Image();
      img.src = dataUrl;
      img.onload = () => {
        const maxW = 320;
        const scale = Math.min(1, maxW / img.naturalWidth);
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        const curLeftMargin =
          getPageMargin(activePageId).marginVals.left * CM_TO_PX;
        const curTopMargin =
          getPageMargin(activePageId).marginVals.top * CM_TO_PX;
        const newImageEl = {
          id: `img_${Date.now()}`,
          pageId: activePageId,
          type: "image",
          img,
          imgSrc: dataUrl,
          x: curLeftMargin + 40,
          y: curTopMargin + 80,
          width: w,
          height: h,
          bounds: {
            minX: curLeftMargin + 34,
            minY: curTopMargin + 74,
            maxX: curLeftMargin + 46 + w,
            maxY: curTopMargin + 86 + h,
          },
        };
        setElements((prev) => [...prev, newImageEl]);
        setSelectedId(newImageEl.id);
        setTool("select");
      };
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function handleAddPageRight(rowId) {
    setPagesLayout((prev) =>
      prev.map((row) => {
        if (row.rowId === rowId && row.pages.length < 2) {
          const newPage = { id: `page_${Date.now()}` };
          setActivePageId(newPage.id);
          setPagesMarginMap((m) => ({
            ...m,
            [newPage.id]: { ...getPageMargin(activePageId) },
          }));
          return { ...row, pages: [...row.pages, newPage] };
        }
        return row;
      }),
    );
  }

  function handleAddPageBottom() {
    const lastRow = pagesLayout[pagesLayout.length - 1];
    const isDoubleSpread = lastRow?.pages.length >= 2;
    const newRowId = `row_${Date.now()}`;
    const newPages = isDoubleSpread
      ? [{ id: `page_${Date.now()}_1` }, { id: `page_${Date.now()}_2` }]
      : [{ id: `page_${Date.now()}` }];
    const currentActiveMargin = getPageMargin(activePageId);
    setPagesMarginMap((m) => {
      const updated = { ...m };
      newPages.forEach((p) => {
        updated[p.id] = { ...currentActiveMargin };
      });
      return updated;
    });
    setPagesLayout((prev) => [...prev, { rowId: newRowId, pages: newPages }]);
    setActivePageId(newPages[0].id);
  }

  async function handleDeletePage(pageIdToDelete) {
    const totalPages = pagesLayout.reduce(
      (acc, row) => acc + row.pages.length,
      0,
    );
    if (totalPages <= 1) {
      notifyWarning("Minimal harus ada 1 halaman pada dokumen!", "Batas Halaman");
      return;
    }
    const confirmed = await askConfirm({
      title: "Hapus Halaman Dokumen?",
      message: "Halaman ini beserta seluruh tulisan dan diagram di dalamnya akan dihapus.",
      confirmText: "Ya, Hapus Halaman",
      variant: "danger",
    });
    if (!confirmed) return;
    setElements((prev) => prev.filter((el) => el.pageId !== pageIdToDelete));
    if (canvasRefs.current[pageIdToDelete])
      delete canvasRefs.current[pageIdToDelete];
    setPagesLayout((prev) => {
      const updated = prev
        .map((row) => ({
          ...row,
          pages: row.pages.filter((p) => p.id !== pageIdToDelete),
        }))
        .filter((row) => row.pages.length > 0);
      const remainingPages = [];
      updated.forEach((r) => r.pages.forEach((p) => remainingPages.push(p.id)));
      if (!remainingPages.includes(activePageId))
        setActivePageId(remainingPages[0]);
      return updated;
    });
    notifyDelete("Halaman dokumen berhasil dihapus.", "Halaman Dihapus 🗑️");
  }

  const commitActiveTextAndSwitchToSelect = () => {
    if (activeTextId) {
      const curId = activeTextId;
      setElements((prev) =>
        prev.filter((el) => !(el.id === curId && el.text.trim() === "")),
      );
      setActiveTextId(null);
      setSelectedId(curId);
      setTool("select");
    }
  };

  function handleWorkspacePointerDown(e) {
    if (
      e.target.closest("button") ||
      e.target.closest("input") ||
      e.target.closest("select") ||
      e.target.closest(".properties-sidebar") ||
      e.target.closest(".figma-top-dock-container") ||
      e.target.closest(".figma-dock-container") ||
      e.target.closest(".luxury-ruler-container") ||
      e.target.closest(".text-selection-box") ||
      e.target.closest(".text-width-drag-handle")
    ) {
      return;
    }

    if (activeTextId) {
      commitActiveTextAndSwitchToSelect();
      return;
    }

    isPanningRef.current = true;
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX - panOffsetRef.current.x,
      y: e.clientY - panOffsetRef.current.y,
    };
  }

  useEffect(() => {
    let panRafId = null;
    let zoomRafId = null;
    let pendingZoom = null;
    let panCommitTimeout = null;

    const handleWheel = (e) => {
      if (e.target.closest(".properties-sidebar")) return;
      e.preventDefault();

      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * 0.007);
        if (pendingZoom === null) pendingZoom = zoomRef.current;
        pendingZoom = Math.max(
          0.25,
          Math.min(3.0, +(pendingZoom * factor).toFixed(3)),
        );

        if (!zoomRafId) {
          zoomRafId = requestAnimationFrame(() => {
            if (pendingZoom !== null) {
              setZoom(pendingZoom);
              pendingZoom = null;
            }
            zoomRafId = null;
          });
        }
      } else {
        const deltaX = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
        const deltaY = e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY;

        panOffsetRef.current = {
          x: panOffsetRef.current.x - deltaX,
          y: panOffsetRef.current.y - deltaY,
        };

        if (!panRafId) {
          panRafId = requestAnimationFrame(() => {
            if (workspaceCenterRef.current) {
              workspaceCenterRef.current.style.transform = `translate3d(${panOffsetRef.current.x}px, ${panOffsetRef.current.y}px, 0)`;
            }
            panRafId = null;
          });
        }

        if (panCommitTimeout) clearTimeout(panCommitTimeout);
        panCommitTimeout = setTimeout(() => {
          setPanOffset({ ...panOffsetRef.current });
        }, 80);
      }
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      window.removeEventListener("wheel", handleWheel);
      if (panRafId) cancelAnimationFrame(panRafId);
      if (zoomRafId) cancelAnimationFrame(zoomRafId);
      if (panCommitTimeout) clearTimeout(panCommitTimeout);
    };
  }, [setZoom, setPanOffset]);

  function getCanvasCoords(e, pageId) {
    const canvas = canvasRefs.current[pageId];
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvasWidth,
      y: ((e.clientY - rect.top) / rect.height) * canvasHeight,
    };
  }

  const getCanvasScale = useCallback((pageId) => {
    const canvas = canvasRefs.current[pageId];
    if (!canvas) return { x: 1, y: 1 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: canvas.width / rect.width,
      y: canvas.height / rect.height,
    };
  }, []);

  const redrawCanvas = useCallback(() => {
    const activeDrag = dragInfoRef.current;
    pagesLayout.forEach((row) => {
      const isDoubleRow = row.pages.length === 2;
      row.pages.forEach((p, pageColIdx) => {
        const canvas = canvasRefs.current[p.id];
        if (!canvas) return;
        const ctx = canvas.getContext("2d");

        const pageMargin = getPageMargin(p.id);
        const marginPx = {
          left: pageMargin.marginVals.left * CM_TO_PX,
          top: pageMargin.marginVals.top * CM_TO_PX,
          right: canvasWidth - pageMargin.marginVals.right * CM_TO_PX,
          bottom: canvasHeight - pageMargin.marginVals.bottom * CM_TO_PX,
        };

        ctx.clearRect(0, 0, canvasWidth, canvasHeight);

        if (paperTemplate === "template1" && templateImagesRef.current.loaded) {
          const templateImg =
            isDoubleRow && pageColIdx === 1
              ? templateImagesRef.current.kanan1
              : templateImagesRef.current.kiri1;
          if (templateImg)
            ctx.drawImage(templateImg, 0, 0, canvasWidth, canvasHeight);
          else {
            ctx.fillStyle = "#faf8f5";
            ctx.fillRect(0, 0, canvasWidth, canvasHeight);
          }
        } else {
          ctx.fillStyle = "#faf8f5";
          ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        }

        if (pageMargin.gridCm > 0) {
          const step = pageMargin.gridCm * CM_TO_PX;
          ctx.save();
          ctx.strokeStyle = "rgba(210, 215, 228, 0.45)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          for (let x = 0; x < canvasWidth; x += step) {
            ctx.moveTo(x, 0);
            ctx.lineTo(canvasWidth, x);
          }
          for (let y = 0; y < canvasHeight; y += step) {
            ctx.moveTo(0, y);
            ctx.lineTo(canvasWidth, y);
          }
          ctx.stroke();
          ctx.restore();
        }

        if (pageMargin.showMargin)
          renderTexturedMargin(ctx, marginPx, pageMargin.marginColor);
        if (isDoubleRow && paperTemplate === "default")
          renderCenterSpineCrease(
            ctx,
            pageColIdx === 0,
            pageColIdx === 1,
            canvasWidth,
            canvasHeight,
          );

        if (
          guideLines.horizontal.length ||
          guideLines.vertical.length ||
          tempGuidePos
        ) {
          ctx.save();
          ctx.strokeStyle = "rgba(178, 146, 227, 0.75)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 4]);
          guideLines.horizontal.forEach((y) => {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvasWidth, y);
          });
          guideLines.vertical.forEach((x) => {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvasHeight);
          });
          if (tempGuidePos) {
            ctx.strokeStyle = "#b292e3";
            ctx.beginPath();
            if (tempGuidePos.type === "h") {
              ctx.moveTo(0, tempGuidePos.pos);
              ctx.lineTo(canvasWidth, tempGuidePos.pos);
            } else {
              ctx.moveTo(tempGuidePos.pos, 0);
              ctx.lineTo(tempGuidePos.pos, canvasHeight);
            }
            ctx.stroke();
          }
          ctx.restore();
        }

        elements.forEach((el) => {
          const isBeingDragged =
            activeDrag.isDragging && activeDrag.elementId === el.id;
          const displayTargetPage = isBeingDragged
            ? activeDrag.currentHoveredPageId || el.pageId
            : el.pageId;

          if (displayTargetPage !== p.id) return;
          if (el.id === activeTextId) return;
          const isSelected = el.id === selectedId;

          ctx.save();
          if (isBeingDragged) {
            if (activeDrag.sourcePageId === p.id) {
              ctx.translate(activeDrag.dxCanvas, activeDrag.dyCanvas);
            } else {
              const sourceCanvas = canvasRefs.current[activeDrag.sourcePageId];
              const targetCanvas = canvasRefs.current[p.id];
              if (sourceCanvas && targetCanvas) {
                const sRect = sourceCanvas.getBoundingClientRect();
                const tRect = targetCanvas.getBoundingClientRect();
                const targetScale = getCanvasScale(p.id);
                const crossDx =
                  (sRect.left - tRect.left) * targetScale.x +
                  activeDrag.dxCanvas;
                const crossDy =
                  (sRect.top - tRect.top) * targetScale.y + activeDrag.dyCanvas;
                ctx.translate(crossDx, crossDy);
              }
            }
          }

          if (el.type === "stroke") {
            ctx.save();
            ctx.globalCompositeOperation = "multiply";
            if (el.cachedPaths?.bleed) {
              ctx.fillStyle = el.color;
              ctx.globalAlpha = 0.22;
              ctx.fill(el.cachedPaths.bleed);
            }
            if (el.cachedPaths?.core) {
              ctx.fillStyle = el.color;
              ctx.globalAlpha = 0.94;
              ctx.fill(el.cachedPaths.core);
            }
            ctx.restore();
            if (isSelected) drawBoundingBox(ctx, getElementBounds(el));
          } else if (el.type === "line") {
            ctx.save();
            ctx.globalCompositeOperation = "multiply";
            if (el.cachedPaths?.bleed) {
              ctx.fillStyle = el.color;
              ctx.globalAlpha = 0.22;
              ctx.fill(el.cachedPaths.bleed);
            }
            if (el.cachedPaths?.core) {
              ctx.fillStyle = el.color;
              ctx.globalAlpha = 0.94;
              ctx.fill(el.cachedPaths.core);
            }
            ctx.restore();
            if (isSelected) drawBoundingBox(ctx, getElementBounds(el));
          } else if (el.type === "shape") {
            ctx.save();
            ctx.globalCompositeOperation = "multiply";
            if (el.cachedPaths?.bleed) {
              ctx.fillStyle = el.color;
              ctx.globalAlpha = 0.22;
              ctx.fill(el.cachedPaths.bleed);
            }
            if (el.cachedPaths?.core) {
              ctx.fillStyle = el.color;
              ctx.globalAlpha = 0.94;
              ctx.fill(el.cachedPaths.core);
            }
            ctx.restore();
            if (isSelected) drawBoundingBox(ctx, getElementBounds(el));
          } else if (el.type === "image" && el.img) {
            ctx.drawImage(el.img, el.x, el.y, el.width, el.height);
            if (isSelected) drawBoundingBox(ctx, getElementBounds(el));
          } else if (el.type === "text") {
            renderNaturalText(ctx, el);
          }
          ctx.restore();
        });

        if (drawingPageIdRef.current === p.id) {
          if (activeStrokeRef.current && tool === "pen") {
            const strokePoints = getStroke(activeStrokeRef.current, {
              size: Math.max(1, penConfig.strokeMm * 5.9),
              thinning: 0.42,
              smoothing: 0.52,
              streamline: 0.36,
              simulatePressure: true,
            });
            const livePath = buildFiberPath(
              strokePoints,
              penConfig.roughness,
              0.45,
            );
            if (livePath) {
              ctx.save();
              ctx.globalCompositeOperation = "multiply";
              ctx.fillStyle = penConfig.color;
              ctx.globalAlpha = 0.94;
              ctx.fill(livePath);
              ctx.restore();
            }
          } else if (activeLineRef.current && tool === "rulerLine") {
            const l = activeLineRef.current;
            const livePaths = createLinePaths(
              l.start,
              l.current,
              Math.max(1, lineConfig.strokeMm * 5.9),
              lineConfig.roughness,
            );
            ctx.save();
            ctx.globalCompositeOperation = "multiply";
            if (livePaths.bleed) {
              ctx.fillStyle = lineConfig.color;
              ctx.globalAlpha = 0.22;
              ctx.fill(livePaths.bleed);
            }
            if (livePaths.core) {
              ctx.fillStyle = lineConfig.color;
              ctx.globalAlpha = 0.94;
              ctx.fill(livePaths.core);
            }
            ctx.restore();
          } else if (activeShapeRef.current && tool === "shape") {
            const s = activeShapeRef.current;
            const livePaths = createShapePaths(
              activeShape,
              s.start.x,
              s.start.y,
              s.current.x,
              s.current.y,
              shapeConfig.strokeMm,
              shapeConfig.roughness,
            );
            if (livePaths?.core) {
              ctx.save();
              ctx.globalCompositeOperation = "multiply";
              ctx.fillStyle = shapeConfig.color;
              ctx.globalAlpha = 0.94;
              ctx.fill(livePaths.core);
              ctx.restore();
            }
          }
        }
      });
    });
  }, [
    elements,
    selectedId,
    activeTextId,
    penConfig,
    lineConfig,
    shapeConfig,
    guideLines,
    tempGuidePos,
    canvasWidth,
    canvasHeight,
    tool,
    activeShape,
    pagesLayout,
    getPageMargin,
    paperTemplate,
    getCanvasScale,
  ]);

  useEffect(() => {
    redrawCanvasRef.current = redrawCanvas;
  }, [redrawCanvas]);

  const scheduleRedraw = useCallback(() => {
    if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    animFrameId.current = requestAnimationFrame(() =>
      redrawCanvasRef.current?.(),
    );
  }, []);

  useEffect(() => {
    scheduleRedraw();
    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, [redrawCanvas, scheduleRedraw]);

  useEffect(() => {
    const imgKiri = new Image();
    imgKiri.src = templateKiri1Img;
    const imgKanan = new Image();
    imgKanan.src = templateKanan1Img;
    let loadedCount = 0;
    const checkLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 2) {
        templateImagesRef.current = {
          kiri1: imgKiri,
          kanan1: imgKanan,
          loaded: true,
        };
        scheduleRedraw();
      }
    };
    imgKiri.onload = checkLoaded;
    imgKanan.onload = checkLoaded;
  }, []);

  const getCanvasSpaceRulerConfig = useCallback(
    (pageId) => {
      const container = multiDocContainerRef.current;
      const canvas = canvasRefs.current[pageId];
      if (!container || !canvas || !rulerConfig) return null;

      const cRect = container.getBoundingClientRect();
      const cvRect = canvas.getBoundingClientRect();

      const rulerCanvasX =
        (cRect.left + rulerConfig.x * displayScale - cvRect.left) /
        displayScale;
      const rulerCanvasY =
        (cRect.top + rulerConfig.y * displayScale - cvRect.top) / displayScale;

      return {
        ...rulerConfig,
        x: rulerCanvasX,
        y: rulerCanvasY,
      };
    },
    [rulerConfig, displayScale],
  );

  const startDraggingElement = (e, el, pageId) => {
    setSelectedId(el.id);
    setIsSidebarOpen(true);
    isPanningRef.current = false;
    setIsPanning(false);

    dragInfoRef.current = {
      isDragging: true,
      elementId: el.id,
      sourcePageId: pageId,
      startCanvasX: getCanvasCoords(e, pageId).x,
      startCanvasY: getCanvasCoords(e, pageId).y,
      initialElement: JSON.parse(JSON.stringify(el)),
      dxCanvas: 0,
      dyCanvas: 0,
      currentHoveredPageId: pageId,
    };

    if (el.type === "text") {
      setTextConfig({
        fontSize: el.fontSize,
        strokeWeight: el.strokeWeight ?? 0.3,
        color: el.color,
        textAlign: el.textAlign,
        lineHeight: el.lineHeight,
        letterSpacing: el.letterSpacing,
        roughness: el.roughness ?? 0.55,
        messiness: el.messiness ?? 0.75,
      });
    }
    scheduleRedraw();
  };

  const handlePointerUp = useCallback(() => {
    if (textSelectionBoxRef.current) {
      textSelectionBoxRef.current.style.transform = "none";
    }

    if (textResizeRef.current.isResizing) {
      textResizeRef.current.isResizing = false;
      return;
    }

    if (dragInfoRef.current.isDragging) {
      const drag = dragInfoRef.current;
      dragInfoRef.current.isDragging = false;

      const targetPageId = drag.currentHoveredPageId || drag.sourcePageId;
      const sourceCanvas = canvasRefs.current[drag.sourcePageId];
      const targetCanvas = canvasRefs.current[targetPageId];

      let shiftX = drag.dxCanvas;
      let shiftY = drag.dyCanvas;

      if (targetPageId !== drag.sourcePageId && sourceCanvas && targetCanvas) {
        const sRect = sourceCanvas.getBoundingClientRect();
        const tRect = targetCanvas.getBoundingClientRect();
        const targetScale = getCanvasScale(targetPageId);
        shiftX += (sRect.left - tRect.left) * targetScale.x;
        shiftY += (sRect.top - tRect.top) * targetScale.y;
      }

      if (
        Math.hypot(drag.dxCanvas, drag.dyCanvas) > 0.5 ||
        targetPageId !== drag.sourcePageId
      ) {
        setElements((prev) =>
          prev.map((el) => {
            if (el.id !== drag.elementId) return el;
            const init = drag.initialElement;

            if (el.type === "text" || el.type === "image") {
              return {
                ...el,
                pageId: targetPageId,
                x: Math.round(init.x + shiftX),
                y: Math.round(init.y + shiftY),
                width: el.width || init.width,
                bounds: null,
              };
            } else if (el.type === "line") {
              const newStart = {
                x: init.start.x + shiftX,
                y: init.start.y + shiftY,
              };
              const newEnd = {
                x: init.end.x + shiftX,
                y: init.end.y + shiftY,
              };
              return {
                ...el,
                pageId: targetPageId,
                start: newStart,
                end: newEnd,
                cachedPaths: createLinePaths(
                  newStart,
                  newEnd,
                  el.size,
                  el.roughness,
                ),
                bounds: null,
              };
            } else if (el.type === "shape") {
              const newStart = {
                x: init.start.x + shiftX,
                y: init.start.y + shiftY,
              };
              const newEnd = {
                x: init.end.x + shiftX,
                y: init.end.y + shiftY,
              };
              return {
                ...el,
                pageId: targetPageId,
                start: newStart,
                end: newEnd,
                cachedPaths: createShapePaths(
                  el.shapeType,
                  newStart.x,
                  newStart.y,
                  newEnd.x,
                  newEnd.y,
                  el.strokeMm,
                  el.roughness,
                ),
                bounds: null,
              };
            } else if (el.type === "stroke") {
              const newPoints = init.points.map(([px, py, pr]) => [
                px + shiftX,
                py + shiftY,
                pr,
              ]);
              return {
                ...el,
                pageId: targetPageId,
                points: newPoints,
                cachedPaths: createStrokePaths(
                  newPoints,
                  el.size,
                  el.roughness,
                ),
                bounds: null,
              };
            }
            return el;
          }),
        );
        setActivePageId(targetPageId);
      }
      scheduleRedraw();
      return;
    }

    if (isPanningRef.current) {
      isPanningRef.current = false;
      setIsPanning(false);
      return;
    }
    if (tool === "select") return;

    const targetPage = drawingPageIdRef.current || activePageId;
    if (tool === "pen" && activeStrokeRef.current) {
      const pts = activeStrokeRef.current;
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const strokeSize = Math.max(1, penConfig.strokeMm * 5.9);
      const cached = createStrokePaths(pts, strokeSize, penConfig.roughness);
      const newStroke = {
        id: `stroke_${Date.now()}`,
        pageId: targetPage,
        type: "stroke",
        points: pts,
        color: penConfig.color,
        size: strokeSize,
        roughness: penConfig.roughness,
        cachedPaths: cached,
        bounds: {
          minX: Math.min(...xs) - 8,
          minY: Math.min(...ys) - 8,
          maxX: Math.max(...xs) + 8,
          maxY: Math.max(...ys) + 8,
        },
      };
      setElements((prev) => [...prev, newStroke]);
      activeStrokeRef.current = null;
      setStrokeStartPoint(null);
      drawingPageIdRef.current = null;
    } else if (tool === "rulerLine" && activeLineRef.current) {
      const l = activeLineRef.current;
      const strokeSize = Math.max(1, lineConfig.strokeMm * 5.9);
      const cached = createLinePaths(
        l.start,
        l.current,
        strokeSize,
        lineConfig.roughness,
      );
      const newLine = {
        id: `line_${Date.now()}`,
        pageId: targetPage,
        type: "line",
        start: l.start,
        end: l.current,
        color: lineConfig.color,
        size: strokeSize,
        roughness: lineConfig.roughness,
        cachedPaths: cached,
        bounds: {
          minX: Math.min(l.start.x, l.current.x) - 8,
          minY: Math.min(l.start.y, l.current.y) - 8,
          maxX: Math.max(l.start.x, l.current.x) + 8,
          maxY: Math.max(l.start.y, l.current.y) + 8,
        },
      };
      setElements((prev) => [...prev, newLine]);
      setRulerLineStart(null);
      activeLineRef.current = null;
      drawingPageIdRef.current = null;
    } else if (tool === "shape" && activeShapeRef.current) {
      const s = activeShapeRef.current;
      const minX = Math.min(s.start.x, s.current.x);
      const minY = Math.min(s.start.y, s.current.y);
      const maxX = Math.max(s.start.x, s.current.x);
      const maxY = Math.max(s.start.y, s.current.y);
      if (maxX - minX > 5 || maxY - minY > 5) {
        const cached = createShapePaths(
          activeShape,
          s.start.x,
          s.start.y,
          s.current.x,
          s.current.y,
          shapeConfig.strokeMm,
          shapeConfig.roughness,
        );
        const newShape = {
          id: `shape_${Date.now()}`,
          pageId: targetPage,
          type: "shape",
          shapeType: activeShape,
          start: s.start,
          end: s.current,
          color: shapeConfig.color,
          strokeMm: shapeConfig.strokeMm,
          roughness: shapeConfig.roughness,
          cachedPaths: cached,
          bounds: {
            minX: minX - 8,
            minY: minY - 8,
            maxX: maxX + 8,
            maxY: maxY + 8,
          },
        };
        setElements((prev) => [...prev, newShape]);
      }
      setShapeStart(null);
      activeShapeRef.current = null;
      drawingPageIdRef.current = null;
    }
  }, [
    tool,
    activePageId,
    penConfig,
    lineConfig,
    shapeConfig,
    activeShape,
    setElements,
    displayScale,
    setActivePageId,
    getCanvasScale,
  ]);

  const handlePointerMove = useCallback(
    (e, pageId) => {
      if (e.buttons !== 1) {
        if (
          dragInfoRef.current.isDragging ||
          isPanningRef.current ||
          textResizeRef.current.isResizing
        )
          handlePointerUp();
        return;
      }

      if (isPanningRef.current) {
        const newX = e.clientX - panStartRef.current.x;
        const newY = e.clientY - panStartRef.current.y;
        panOffsetRef.current = { x: newX, y: newY };
        if (workspaceCenterRef.current) {
          workspaceCenterRef.current.style.transform = `translate3d(${newX}px, ${newY}px, 0)`;
        }
        return;
      }

      if (drawingPageIdRef.current && drawingPageIdRef.current !== pageId)
        return;

      const { x, y } = getCanvasCoords(e, pageId);

      if (tool === "pen" && activeStrokeRef.current) {
        let targetX = x;
        let targetY = y;
        const localRuler = getCanvasSpaceRulerConfig(pageId);
        const rulerSnap = snapToPhysicalRuler(
          x,
          y,
          localRuler,
          showPhysicalRuler,
        );
        if (rulerSnap.snapped) {
          targetX = rulerSnap.x;
          targetY = rulerSnap.y;
        } else if (e.shiftKey && strokeStartPoint) {
          const dx = Math.abs(x - strokeStartPoint.x);
          const dy = Math.abs(y - strokeStartPoint.y);
          if (dx > dy) targetY = strokeStartPoint.y;
          else targetX = strokeStartPoint.x;
          activeStrokeRef.current = [
            [strokeStartPoint.x, strokeStartPoint.y, 0.5],
            [targetX, targetY, 0.5],
          ];
          scheduleRedraw();
          return;
        }
        activeStrokeRef.current.push([targetX, targetY, e.pressure || 0.5]);
        scheduleRedraw();
      } else if (tool === "rulerLine" && rulerLineStart) {
        let targetX = x;
        let targetY = y;
        if (e.shiftKey) {
          const dx = Math.abs(x - rulerLineStart.x);
          const dy = Math.abs(y - rulerLineStart.y);
          if (dx > dy) targetY = rulerLineStart.y;
          else targetX = rulerLineStart.x;
        }
        activeLineRef.current = {
          start: rulerLineStart,
          current: { x: targetX, y: targetY },
        };
        scheduleRedraw();
      } else if (tool === "shape" && shapeStart) {
        let targetX = x;
        let targetY = y;
        if (e.shiftKey && activeShape !== "arrow") {
          const side = Math.max(
            Math.abs(x - shapeStart.x),
            Math.abs(y - shapeStart.y),
          );
          targetX = shapeStart.x + (x >= shapeStart.x ? side : -side);
          targetY = shapeStart.y + (y >= shapeStart.y ? side : -side);
        }
        activeShapeRef.current = {
          start: shapeStart,
          current: { x: targetX, y: targetY },
        };
        scheduleRedraw();
      }
    },
    [
      tool,
      strokeStartPoint,
      rulerLineStart,
      shapeStart,
      activeShape,
      showPhysicalRuler,
      scheduleRedraw,
      handlePointerUp,
      displayScale,
      getCanvasSpaceRulerConfig,
    ],
  );

  const handlePointerDown = useCallback(
    (e, pageId) => {
      e.stopPropagation();

      if (activeTextId) {
        commitActiveTextAndSwitchToSelect();
        return;
      }

      setActivePageId(pageId);
      drawingPageIdRef.current = pageId;
      if (document.activeElement && document.activeElement !== document.body)
        document.activeElement.blur();

      if (isSpacePressed || e.button === 1) {
        e.preventDefault();
        isPanningRef.current = true;
        setIsPanning(true);
        panStartRef.current = {
          x: e.clientX - panOffsetRef.current.x,
          y: e.clientY - panOffsetRef.current.y,
        };
        return;
      }
      const { x, y } = getCanvasCoords(e, pageId);

      if (tool === "text") {
        let startX = x;
        const curLeftMargin = getPageMargin(pageId).marginVals.left * CM_TO_PX;
        if (Math.abs(x - curLeftMargin) < 60) startX = curLeftMargin;

        const newId = `text_${Date.now()}`;
        const newText = {
          id: newId,
          pageId: pageId,
          type: "text",
          text: "",
          x: startX,
          y: y,
          width: 260,
          ...textConfig,
          bounds: null,
        };
        setElements((prev) => [...prev, newText]);
        setActiveTextId(newId);
        setSelectedId(newId);
        setIsSidebarOpen(true);
        setTimeout(() => {
          inlineTextareaRef.current?.focus();
        }, 50);
        return;
      }

      if (tool === "select") {
        const pageElements = elements.filter((el) => el.pageId === pageId);
        const clickedEl = [...pageElements]
          .reverse()
          .find((el) => hitTest(el, x, y));

        if (clickedEl) {
          startDraggingElement(e, clickedEl, pageId);
        } else {
          setSelectedId(null);
          dragInfoRef.current.isDragging = false;
          isPanningRef.current = true;
          setIsPanning(true);
          panStartRef.current = {
            x: e.clientX - panOffsetRef.current.x,
            y: e.clientY - panOffsetRef.current.y,
          };
        }
        return;
      }

      if (tool === "pen") {
        const localRuler = getCanvasSpaceRulerConfig(pageId);
        const snapped = snapToPhysicalRuler(
          x,
          y,
          localRuler,
          showPhysicalRuler,
        );
        setStrokeStartPoint({ x: snapped.x, y: snapped.y });
        activeStrokeRef.current = [[snapped.x, snapped.y, e.pressure || 0.5]];
        scheduleRedraw();
      } else if (tool === "rulerLine") {
        setRulerLineStart({ x, y });
        activeLineRef.current = { start: { x, y }, current: { x, y } };
      } else if (tool === "shape") {
        setShapeStart({ x, y });
        activeShapeRef.current = { start: { x, y }, current: { x, y } };
      }
    },
    [
      activeTextId,
      isSpacePressed,
      tool,
      elements,
      textConfig,
      getPageMargin,
      showPhysicalRuler,
      scheduleRedraw,
      setActivePageId,
      setElements,
      setIsSidebarOpen,
      getCanvasSpaceRulerConfig,
    ],
  );

  function handleRulerPointerDown(e, action) {
    e.stopPropagation();
    e.preventDefault();

    isPanningRef.current = false;
    setIsPanning(false);

    const container = multiDocContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();

    rulerLivePosRef.current = {
      x: rulerConfig.x,
      y: rulerConfig.y,
      angle: rulerConfig.angle,
    };

    if (action === "move") {
      setIsDraggingRuler(true);
      setRulerDragOffset({
        x: (e.clientX - rect.left) / displayScale - rulerConfig.x,
        y: (e.clientY - rect.top) / displayScale - rulerConfig.y,
      });
    } else if (action === "rotate") {
      setIsRotatingRuler(true);
    }
  }

  useEffect(() => {
    const handleGlobalMouseMove = (e) => {
      if (
        isDraggingRuler &&
        multiDocContainerRef.current &&
        rulerDOMRef.current
      ) {
        const rect = multiDocContainerRef.current.getBoundingClientRect();
        const newX = (e.clientX - rect.left) / displayScale - rulerDragOffset.x;
        const newY = (e.clientY - rect.top) / displayScale - rulerDragOffset.y;
        rulerLivePosRef.current.x = newX;
        rulerLivePosRef.current.y = newY;
        rulerDOMRef.current.style.transform = `translate(${newX * displayScale}px, ${newY * displayScale}px) rotate(${rulerLivePosRef.current.angle}deg)`;
        return;
      }

      if (
        isRotatingRuler &&
        multiDocContainerRef.current &&
        rulerDOMRef.current
      ) {
        const rect = multiDocContainerRef.current.getBoundingClientRect();
        const originX = rect.left + rulerLivePosRef.current.x * displayScale;
        const originY = rect.top + rulerLivePosRef.current.y * displayScale;
        let angle =
          (Math.atan2(e.clientY - originY, e.clientX - originX) * 180) /
          Math.PI;
        if (e.shiftKey) angle = Math.round(angle / 45) * 45;
        rulerLivePosRef.current.angle = angle;
        rulerDOMRef.current.style.transform = `translate(${rulerLivePosRef.current.x * displayScale}px, ${rulerLivePosRef.current.y * displayScale}px) rotate(${angle}deg)`;
        return;
      }

      if (textResizeRef.current.isResizing) {
        const tr = textResizeRef.current;
        const delta = (e.clientX - tr.startClientX) / displayScale;
        const newWidth = Math.max(50, Math.round(tr.initialWidth + delta));
        setElements((prev) =>
          prev.map((el) =>
            el.id === tr.elementId ? { ...el, width: newWidth } : el,
          ),
        );
        scheduleRedraw();
        return;
      }

      if (tool === "select" && dragInfoRef.current.isDragging) {
        const drag = dragInfoRef.current;
        const scale = getCanvasScale(drag.sourcePageId);
        const pointer = getCanvasCoords(e, drag.sourcePageId);
        drag.dxCanvas = pointer.x - drag.startCanvasX;
        drag.dyCanvas = pointer.y - drag.startCanvasY;

        if (textSelectionBoxRef.current) {
          textSelectionBoxRef.current.style.transform = `translate3d(${drag.dxCanvas / scale.x}px, ${drag.dyCanvas / scale.y}px, 0)`;
        }

        for (const row of pagesLayout) {
          for (const p of row.pages) {
            const canvas = canvasRefs.current[p.id];
            if (canvas) {
              const rect = canvas.getBoundingClientRect();
              if (
                e.clientX >= rect.left &&
                e.clientX <= rect.right &&
                e.clientY >= rect.top &&
                e.clientY <= rect.bottom
              ) {
                drag.currentHoveredPageId = p.id;
                break;
              }
            }
          }
        }
        scheduleRedraw();
        return;
      }

      if (isPanningRef.current) {
        const newX = e.clientX - panStartRef.current.x;
        const newY = e.clientY - panStartRef.current.y;
        panOffsetRef.current = { x: newX, y: newY };
        if (workspaceCenterRef.current) {
          workspaceCenterRef.current.style.transform = `translate3d(${newX}px, ${newY}px, 0)`;
        }
        return;
      }

      const activeCanvas = canvasRefs.current[activePageId];
      if (draggingGuide && activeCanvas) {
        const rect = activeCanvas.getBoundingClientRect();
        if (draggingGuide === "h")
          setTempGuidePos({
            type: "h",
            pos: ((e.clientY - rect.top) / rect.height) * canvasHeight,
          });
        else
          setTempGuidePos({
            type: "v",
            pos: ((e.clientX - rect.left) / rect.width) * canvasWidth,
          });
      }
    };

    const handleGlobalMouseUp = () => {
      if (isDraggingRuler) {
        setIsDraggingRuler(false);
        setRulerConfig((prev) => ({
          ...prev,
          x: rulerLivePosRef.current.x,
          y: rulerLivePosRef.current.y,
        }));
      }
      if (isRotatingRuler) {
        setIsRotatingRuler(false);
        setRulerConfig((prev) => ({
          ...prev,
          angle: rulerLivePosRef.current.angle,
        }));
      }
      if (textResizeRef.current.isResizing) {
        textResizeRef.current.isResizing = false;
      }
      if (isPanningRef.current) {
        isPanningRef.current = false;
        setIsPanning(false);
        setPanOffset({ ...panOffsetRef.current });
      }
      if (dragInfoRef.current.isDragging) {
        handlePointerUp();
      }
      if (draggingGuide && tempGuidePos) {
        if (tempGuidePos.type === "h")
          setGuideLines((prev) => ({
            ...prev,
            horizontal: [...prev.horizontal, tempGuidePos.pos],
          }));
        else
          setGuideLines((prev) => ({
            ...prev,
            vertical: [...prev.vertical, tempGuidePos.pos],
          }));
        setDraggingGuide(null);
        setTempGuidePos(null);
      }
    };

    window.addEventListener("pointermove", handleGlobalMouseMove);
    window.addEventListener("pointerup", handleGlobalMouseUp);
    return () => {
      window.removeEventListener("pointermove", handleGlobalMouseMove);
      window.removeEventListener("pointerup", handleGlobalMouseUp);
    };
  }, [
    isDraggingRuler,
    isRotatingRuler,
    rulerDragOffset,
    draggingGuide,
    tempGuidePos,
    canvasWidth,
    canvasHeight,
    displayScale,
    getCanvasScale,
    handlePointerUp,
    setPanOffset,
    setRulerConfig,
    tool,
    activePageId,
    pagesLayout,
  ]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeTag = document.activeElement?.tagName;
      const activeType = document.activeElement?.type;
      const isTypingText =
        activeTag === "TEXTAREA" ||
        (activeTag === "INPUT" &&
          ["text", "number", "search", "email", "password"].includes(
            activeType,
          ));
      if (isTypingText) return;
      const isCmdOrCtrl = e.ctrlKey || e.metaKey;

      if (!isCmdOrCtrl) {
        if (e.key === "v" || e.key === "V") {
          e.preventDefault();
          commitActiveTextAndSwitchToSelect();
          setTool("select");
          return;
        }
        if (e.key === "p" || e.key === "P") {
          e.preventDefault();
          commitActiveTextAndSwitchToSelect();
          setTool("pen");
          setSelectedId(null);
          return;
        }
        if (e.key === "l" || e.key === "L") {
          e.preventDefault();
          commitActiveTextAndSwitchToSelect();
          setTool("rulerLine");
          setSelectedId(null);
          return;
        }
        if (e.key === "r" || e.key === "R") {
          e.preventDefault();
          commitActiveTextAndSwitchToSelect();
          setActiveShape("rectangle");
          setTool("shape");
          setSelectedId(null);
          setIsSidebarOpen(true);
          return;
        }
        if (e.key === "o" || e.key === "O") {
          e.preventDefault();
          commitActiveTextAndSwitchToSelect();
          setActiveShape("ellipse");
          setTool("shape");
          setSelectedId(null);
          setIsSidebarOpen(true);
          return;
        }
        if (e.key === "t" || e.key === "T") {
          e.preventDefault();
          commitActiveTextAndSwitchToSelect();
          setTool("text");
          setSelectedId(null);
          return;
        }
        if (e.key === "m" || e.key === "M") {
          e.preventDefault();
          setShowPhysicalRuler((prev) => !prev);
          return;
        }
        if (e.key === "+" || e.key === "=") {
          e.preventDefault();
          handleZoomIn();
          return;
        }
        if (e.key === "-" || e.key === "_") {
          e.preventDefault();
          handleZoomOut();
          return;
        }
        if (e.key === "0") {
          e.preventDefault();
          handleResetView();
          return;
        }
      }

      if (isCmdOrCtrl && (e.key === "z" || e.key === "Z")) {
        e.preventDefault();
        setElements((p) => p.slice(0, -1));
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        setElements((prev) => prev.filter((el) => el.id !== selectedId));
        setSelectedId(null);
        setActiveTextId(null);
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    selectedId,
    elements,
    setElements,
    setIsSidebarOpen,
    setShowPhysicalRuler,
    activeTextId,
  ]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (shapeMenuRef.current && !shapeMenuRef.current.contains(e.target)) {
        setIsShapeMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function updateActiveTextProps(key, value) {
    setTextConfig((prev) => ({ ...prev, [key]: value }));
    if (selectedId)
      setElements((prev) =>
        prev.map((el) =>
          el.id === selectedId && el.type === "text"
            ? { ...el, [key]: value, bounds: null }
            : el,
        ),
      );
  }

  function updateActiveShapeProps(key, value) {
    setShapeConfig((prev) => ({ ...prev, [key]: value }));
    if (selectedId) {
      setElements((prev) =>
        prev.map((el) => {
          if (el.id === selectedId && el.type === "shape") {
            const updated = { ...el, [key]: value };
            updated.cachedPaths = createShapePaths(
              updated.shapeType,
              updated.start.x,
              updated.start.y,
              updated.end.x,
              updated.end.y,
              updated.strokeMm,
              updated.roughness,
            );
            return updated;
          }
          return el;
        }),
      );
    }
  }

  function updateActiveStrokeProps(key, value) {
    setPenConfig((prev) => ({ ...prev, [key]: value }));
    if (selectedId) {
      setElements((prev) =>
        prev.map((el) => {
          if (el.id === selectedId && el.type === "stroke") {
            const updated = { ...el, [key]: value };
            if (key === "strokeMm") updated.size = Math.max(1, value * 5.9);
            updated.cachedPaths = createStrokePaths(
              updated.points,
              updated.size,
              updated.roughness,
            );
            return updated;
          }
          return el;
        }),
      );
    }
  }

  function updateActiveLineProps(key, value) {
    setLineConfig((prev) => ({ ...prev, [key]: value }));
    if (selectedId) {
      setElements((prev) =>
        prev.map((el) => {
          if (el.id === selectedId && el.type === "line") {
            const updated = { ...el, [key]: value };
            if (key === "strokeMm") updated.size = Math.max(1, value * 5.9);
            updated.cachedPaths = createLinePaths(
              updated.start,
              updated.end,
              updated.size,
              updated.roughness,
            );
            return updated;
          }
          return el;
        }),
      );
    }
  }

  function updateActivePageMarginProp(key, value) {
    setPagesMarginMap((prev) => ({
      ...prev,
      [activePageId]: {
        ...(prev[activePageId] || DEFAULT_MARGIN),
        [key]: value,
      },
    }));
  }

  function updateActivePageMarginVals(side, val) {
    setPagesMarginMap((prev) => ({
      ...prev,
      [activePageId]: {
        ...(prev[activePageId] || DEFAULT_MARGIN),
        marginVals: {
          ...(prev[activePageId] || DEFAULT_MARGIN).marginVals,
          [side]: Number(val),
        },
      },
    }));
  }

  function handleApplyMarginToAllPages() {
    const current = getPageMargin(activePageId);
    const newMap = {};
    pagesLayout.forEach((row) =>
      row.pages.forEach((p) => {
        newMap[p.id] = JSON.parse(JSON.stringify(current));
      }),
    );
    setPagesMarginMap(newMap);
    notifySuccess("Margin Disinkronkan", "Batas margin berhasil disinkronkan ke seluruh halaman!");
  }

  return (
    <div className="app-container">
      {/* FLOATING TOP DOCK */}
      <div
        className={`figma-top-dock-container ${isSidebarOpen ? "sidebar-open" : ""}`}
      >
        <div className="figma-top-dock">
          <div className="dock-select-wrapper" title="Ukuran Kertas">
            <span className="dock-mini-label">Kertas:</span>
            <ClaySelect
              compact
              value={paperKey}
              onChange={(val) => setPaperKey(val)}
              triggerClassName="dock-custom-select-trigger"
              options={[
                { value: "A3", label: "A3 (29.7 × 42 cm)", group: "Seri A (ISO)" },
                { value: "A4", label: "A4 (21.0 × 29.7 cm)", group: "Seri A (ISO)" },
                { value: "A5", label: "A5 (14.8 × 21 cm)", group: "Seri A (ISO)" },
                { value: "B4", label: "B4 (25.0 × 35.3 cm)", group: "Seri B (ISO)" },
                { value: "B5", label: "B5 (17.6 × 25 cm)", group: "Seri B (ISO)" },
                { value: "F4", label: "F4 / Folio (21.5 × 33 cm)", group: "Standar Kampus" },
                { value: "Letter", label: "Letter (21.6 × 27.9 cm)", group: "Standar Kampus" },
                { value: "Legal", label: "Legal (21.6 × 35.6 cm)", group: "Standar Kampus" },
              ]}
            />
          </div>

          <div className="dock-select-wrapper" title="Template Kertas">
            <span className="dock-mini-label">Template:</span>
            <ClaySelect
              compact
              value={paperTemplate}
              onChange={(val) => setPaperTemplate(val)}
              triggerClassName="dock-custom-select-trigger"
              options={[
                { value: "default", label: "Polos" },
                { value: "template1", label: "Template 1" },
              ]}
            />
          </div>

          <div className="dock-divider" />

          <div className="dock-zoom-group">
            <button
              className="dock-zoom-btn"
              onClick={handleZoomOut}
              title="Zoom Out (-)"
            >
              ➖
            </button>
            <span
              className="dock-zoom-val"
              onClick={handleResetView}
              title="Reset (100%)"
            >
              {Math.round(zoom * 100)}%
            </span>
            <button
              className="dock-zoom-btn"
              onClick={handleZoomIn}
              title="Zoom In (+)"
            >
              ➕
            </button>
            <button
              className="dock-zoom-btn"
              onClick={handleResetView}
              title="Reset Posisi (100%)"
            >
              🎯
            </button>
          </div>

          <div className="dock-divider" />

          <button
            className="dock-pill-btn"
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
          >
            <span>↩</span>
            <span className="dock-text">Undo</span>
          </button>
          <button
            className="dock-pill-btn btn-danger-hover"
            onClick={handleClearAll}
            title="Hapus Semua"
          >
            <span>🗑️</span>
            <span className="dock-text">Hapus</span>
          </button>

          <button
            className="dock-pill-btn btn-export-highlight"
            onClick={handleExportPDF}
            title="Download PDF"
          >
            <span>📄</span>
            <span className="dock-text">Export PDF</span>
          </button>
        </div>
      </div>

      {/* WORKSPACE & CANVAS */}
      <div className="main-layout">
        <main
          ref={workspaceRef}
          className={`workspace-area ${isPanning ? "is-panning" : ""}`}
          onPointerDown={handleWorkspacePointerDown}
        >
          <div
            ref={workspaceCenterRef}
            className="workspace-center-wrapper"
            style={{
              transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0)`,
            }}
          >
            <div
              ref={multiDocContainerRef}
              className="multi-document-container"
              style={{ position: "relative" }}
            >
              {pagesLayout.map((row, rowIdx) => {
                const sheetNumber = rowIdx + 1;
                const isDoubleRow = row.pages.length === 2;
                const pageOffsetBeforeRow = pagesLayout
                  .slice(0, rowIdx)
                  .reduce((sum, r) => sum + r.pages.length, 0);

                return (
                  <div key={row.rowId} className="spread-row-container">
                    <div
                      className={`spread-pages-group ${isDoubleRow ? "is-spread-pair" : ""}`}
                    >
                      {row.pages.map((p, pageColIdx) => {
                        const thisPageNum = pageOffsetBeforeRow + pageColIdx + 1;
                        const isLeft = pageColIdx === 0;
                        const isRight = pageColIdx === 1;

                        const isTextSelectedOnThisPage =
                          selectedElement &&
                          selectedElement.type === "text" &&
                          selectedElement.pageId === p.id &&
                          !activeTextId &&
                          tool === "select";

                        const textBounds = isTextSelectedOnThisPage
                          ? getElementBounds(selectedElement)
                          : null;

                        return (
                          <div
                            key={p.id}
                            className={`page-sheet-card ${isDoubleRow ? (isLeft ? "sheet-left" : "sheet-right") : "sheet-single"}`}
                            onClick={() => setActivePageId(p.id)}
                          >
                            <div className="page-sheet-top-bar">
                              <span
                                className={`page-sheet-indicator ${activePageId === p.id ? "active-badge" : ""}`}
                              >
                                Lembar {sheetNumber} • Hal. {thisPageNum}{" "}
                                {isRight
                                  ? "(Kanan)"
                                  : isLeft && isDoubleRow
                                    ? "(Kiri)"
                                    : ""}
                              </span>
                              <button
                                className="delete-page-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeletePage(p.id);
                                }}
                                title="Hapus halaman ini"
                              >
                                🗑️ Hapus Hal.
                              </button>
                            </div>

                            <div
                              className={`docs-ruler-layout ${isRight ? "right-page-layout" : "left-page-layout"}`}
                            >
                              <div className="ruler-corner" />
                              <div
                                className="horizontal-ruler"
                                onMouseDown={() => setDraggingGuide("h")}
                              >
                                {Array.from({
                                  length: horizontalTicksCount + 1,
                                }).map((_, i) => (
                                  <div
                                    key={i}
                                    className="ruler-tick-h"
                                    style={{ left: `${(i / paper.w) * 100}%` }}
                                  >
                                    <span
                                      className={`tick-number ${i === horizontalTicksCount ? "tick-edge-right" : ""}`}
                                    >
                                      {i}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              <div
                                className="vertical-ruler"
                                onMouseDown={() => setDraggingGuide("v")}
                              >
                                {Array.from({
                                  length: verticalTicksCount + 1,
                                }).map((_, i) => (
                                  <div
                                    key={i}
                                    className="ruler-tick-v"
                                    style={{ top: `${(i / paper.h) * 100}%` }}
                                  >
                                    <span
                                      className={`tick-number ${i === verticalTicksCount ? "tick-edge-bottom" : ""}`}
                                    >
                                      {i}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              <div className="canvas-wrapper">
                                <canvas
                                  ref={(el) => {
                                    if (el) canvasRefs.current[p.id] = el;
                                  }}
                                  tabIndex={0}
                                  width={canvasWidth}
                                  height={canvasHeight}
                                  onPointerDown={(e) =>
                                    handlePointerDown(e, p.id)
                                  }
                                  onPointerMove={(e) =>
                                    handlePointerMove(e, p.id)
                                  }
                                  onPointerUp={handlePointerUp}
                                  onDoubleClick={(e) => {
                                    if (tool !== "select") return;
                                    const { x, y } = getCanvasCoords(e, p.id);
                                    const pageElements = elements.filter(
                                      (el) => el.pageId === p.id,
                                    );
                                    const clicked = [...pageElements]
                                      .reverse()
                                      .find(
                                        (el) =>
                                          el.type === "text" &&
                                          hitTest(el, x, y),
                                      );
                                    if (clicked) {
                                      setActiveTextId(clicked.id);
                                      setSelectedId(clicked.id);
                                      setIsSidebarOpen(true);
                                    }
                                  }}
                                  className={`main-canvas ${tool}`}
                                  style={{
                                    width: `${canvasWidth * displayScale}px`,
                                    height: `${canvasHeight * displayScale}px`,
                                    outline: "none",
                                    cursor: isPanning ? "grabbing" : undefined,
                                  }}
                                />

                                {/* KOTAK SELEKSI DENGAN HANDLE GESER LEBAR */}
                                {isTextSelectedOnThisPage && textBounds && (
                                  <div
                                    ref={textSelectionBoxRef}
                                    className="text-selection-box"
                                    style={{
                                      position: "absolute",
                                      left: `${textBounds.minX * displayScale}px`,
                                      top: `${textBounds.minY * displayScale}px`,
                                      width: `${(textBounds.maxX - textBounds.minX) * displayScale}px`,
                                      height: `${(textBounds.maxY - textBounds.minY) * displayScale}px`,
                                      cursor: "move",
                                    }}
                                    onPointerDown={(e) => {
                                      e.stopPropagation();
                                      startDraggingElement(
                                        e,
                                        selectedElement,
                                        p.id,
                                      );
                                    }}
                                    onDoubleClick={(e) => {
                                      e.stopPropagation();
                                      setActiveTextId(selectedElement.id);
                                      setIsSidebarOpen(true);
                                    }}
                                  >
                                    <div className="text-selection-border" />
                                    <div
                                      className="text-width-drag-handle"
                                      title="Tarik ujung kanan untuk mengatur lebar baris teks"
                                      onPointerDown={(e) => {
                                        e.stopPropagation();
                                        e.preventDefault();
                                        textResizeRef.current = {
                                          isResizing: true,
                                          elementId: selectedElement.id,
                                          startClientX: e.clientX,
                                          initialWidth:
                                            selectedElement.width || 260,
                                        };
                                      }}
                                    >
                                      <div className="drag-handle-pill" />
                                    </div>
                                  </div>
                                )}

                                {/* TEXTAREA EDITING TEKS */}
                                {activeEditingElement &&
                                  activeEditingElement.pageId === p.id && (
                                    <textarea
                                      ref={inlineTextareaRef}
                                      autoFocus
                                      className="inline-canvas-textarea"
                                      style={{
                                        left: `${activeEditingElement.x * displayScale}px`,
                                        top: `${(activeEditingElement.y - activeEditingElement.fontSize) * displayScale}px`,
                                        width: `${(activeEditingElement.width || 260) * displayScale}px`,
                                        fontSize: `${activeEditingElement.fontSize * displayScale}px`,
                                        lineHeight:
                                          activeEditingElement.lineHeight ||
                                          1.5,
                                        letterSpacing: `${(activeEditingElement.letterSpacing || 0) * displayScale}px`,
                                        color: activeEditingElement.color,
                                        textAlign:
                                          activeEditingElement.textAlign,
                                      }}
                                      value={activeEditingElement.text}
                                      placeholder="Ketik teks di sini..."
                                      onChange={(e) => {
                                        const newText = e.target.value;
                                        setElements((prev) =>
                                          prev.map((el) =>
                                            el.id === activeTextId
                                              ? { ...el, text: newText }
                                              : el,
                                          ),
                                        );
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === "Escape") {
                                          commitActiveTextAndSwitchToSelect();
                                        }
                                      }}
                                    />
                                  )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {row.pages.length < 2 && (
                      <div className="add-right-column-slot">
                        <button
                          className="btn-add-page-right"
                          onClick={() => handleAddPageRight(row.rowId)}
                          title="Jadikan 1 Lembar Folio"
                        >
                          <span className="add-page-icon">➕</span>
                          <span className="add-page-label">
                            Jadikan 1 Lembar (Kanan)
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* PENGGARIS DI LUAR KERTAS */}
              {showPhysicalRuler && (
                <div
                  ref={rulerDOMRef}
                  className="luxury-ruler-container"
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    transform: `translate(${rulerConfig.x * displayScale}px, ${rulerConfig.y * displayScale}px) rotate(${rulerConfig.angle}deg)`,
                    width: `${rulerConfig.lengthCm * (CM_TO_PX * displayScale)}px`,
                    height: `${rulerConfig.thickness}px`,
                    zIndex: 95,
                  }}
                >
                  <div
                    className="luxury-ruler-body"
                    onPointerDown={(e) => handleRulerPointerDown(e, "move")}
                    title="Geser penggaris"
                  >
                    <div className="luxury-beveled-edge" />
                    <div className="luxury-scale-ticks">
                      {Array.from({
                        length: rulerConfig.lengthCm * 10 + 1,
                      }).map((_, mm) => {
                        const isCm = mm % 10 === 0;
                        const isHalfCm = mm % 5 === 0 && !isCm;
                        const cmValue = mm / 10;
                        const leftPos = (mm / 10) * (CM_TO_PX * displayScale);
                        return (
                          <div
                            key={mm}
                            className={`ruler-notch ${isCm ? "cm-notch" : isHalfCm ? "half-notch" : "mm-notch"}`}
                            style={{ left: `${leftPos}px` }}
                          >
                            {isCm && (
                              <span className="ruler-numeral">{cmValue}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div className="luxury-grip-groove">
                      <span className="luxury-brand-tag">
                        ARCHITECTURAL ACRYLIC RULER
                      </span>
                    </div>
                  </div>
                  <div
                    className="luxury-rotate-knob"
                    onPointerDown={(e) => handleRulerPointerDown(e, "rotate")}
                    title="Tahan & putar derajat"
                  >
                    <div className="knob-inner">
                      <span className="knob-icon">🧭</span>
                      <span className="knob-angle">
                        {Math.round(rulerConfig.angle)}°
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="add-bottom-row-slot">
                <button
                  className="btn-add-page-bottom"
                  onClick={handleAddPageBottom}
                  title="Tambah Lembar Baru ke Bawah"
                >
                  <span className="add-page-icon">➕</span>
                  <span className="add-page-label">
                    Tambah Lembar Baru (Bawah)
                  </span>
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* SIDEBAR PROPERTI KANAN */}
        <button
          className={`sidebar-floating-toggle ${isSidebarOpen ? "open" : "closed"}`}
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          title={isSidebarOpen ? "Tutup Properti" : "Buka Properti"}
        >
          {isSidebarOpen ? "›" : "‹"}
        </button>

        <aside
          className={`properties-sidebar ${!isSidebarOpen ? "closed" : ""}`}
        >
          {(tool === "text" ||
            (selectedElement && selectedElement.type === "text")) && (
            <div className="sidebar-section">
              <div className="section-title">
                <span>🔤 Format Teks</span>
                {selectedElement && (
                  <button
                    className="btn-delete-element"
                    onClick={() => {
                      setElements((prev) =>
                        prev.filter((el) => el.id !== selectedId),
                      );
                      setSelectedId(null);
                      setActiveTextId(null);
                    }}
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="prop-row">
                <span className="prop-label">Ukuran Font</span>
                <div className="input-with-stepper">
                  <input
                    type="number"
                    min="12"
                    max="90"
                    value={textConfig.fontSize}
                    onChange={(e) =>
                      updateActiveTextProps("fontSize", Number(e.target.value))
                    }
                  />
                  <span className="input-unit">px</span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Lebar Kotak</span>
                <div className="input-with-stepper">
                  <input
                    type="number"
                    min="60"
                    max="1200"
                    step="10"
                    value={
                      selectedElement && selectedElement.type === "text"
                        ? selectedElement.width || 260
                        : 260
                    }
                    onChange={(e) =>
                      updateActiveTextProps("width", Number(e.target.value))
                    }
                  />
                  <span className="input-unit">px</span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Ketebalan Teks</span>
                <div className="slider-value-box">
                  <input
                    type="range"
                    min="0.0"
                    max="1.2"
                    step="0.05"
                    value={
                      textConfig.strokeWeight !== undefined
                        ? textConfig.strokeWeight
                        : 0.3
                    }
                    onChange={(e) =>
                      updateActiveTextProps(
                        "strokeWeight",
                        Number(e.target.value),
                      )
                    }
                  />
                  <span className="slider-label">
                    {(textConfig.strokeWeight ?? 0.3).toFixed(2)}mm
                  </span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Tekstur Serat</span>
                <div className="slider-value-box">
                  <input
                    type="range"
                    min="0.0"
                    max="1.2"
                    step="0.05"
                    value={textConfig.roughness}
                    onChange={(e) =>
                      updateActiveTextProps("roughness", Number(e.target.value))
                    }
                  />
                  <span className="slider-label">
                    {Math.round(textConfig.roughness * 100)}%
                  </span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Ketidakrapian</span>
                <div className="slider-value-box">
                  <input
                    type="range"
                    min="0.0"
                    max="1.5"
                    step="0.05"
                    value={
                      textConfig.messiness !== undefined
                        ? textConfig.messiness
                        : 0.75
                    }
                    onChange={(e) =>
                      updateActiveTextProps("messiness", Number(e.target.value))
                    }
                  />
                  <span className="slider-label">
                    {Math.round((textConfig.messiness ?? 0.75) * 100)}%
                  </span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Perataan</span>
                <div className="segmented-control">
                  {["left", "center", "right"].map((align) => (
                    <button
                      key={align}
                      className={`seg-btn ${textConfig.textAlign === align ? "active" : ""}`}
                      onClick={() => updateActiveTextProps("textAlign", align)}
                    >
                      {align === "left"
                        ? "Kiri"
                        : align === "center"
                          ? "Tengah"
                          : "Kanan"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Spasi Baris</span>
                <div className="input-with-stepper">
                  <input
                    type="number"
                    step="0.1"
                    min="1.0"
                    max="3.0"
                    value={textConfig.lineHeight}
                    onChange={(e) =>
                      updateActiveTextProps(
                        "lineHeight",
                        Number(e.target.value),
                      )
                    }
                  />
                  <span className="input-unit">x</span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Jarak Huruf</span>
                <div className="input-with-stepper">
                  <input
                    type="number"
                    step="0.1"
                    min="-1"
                    max="5"
                    value={textConfig.letterSpacing}
                    onChange={(e) =>
                      updateActiveTextProps(
                        "letterSpacing",
                        Number(e.target.value),
                      )
                    }
                  />
                  <span className="input-unit">px</span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Warna Teks</span>
                <div className="color-swatch-container">
                  {["#16181f", "#192b49", "#1d4ed8", "#dc2626"].map((c) => (
                    <button
                      key={c}
                      className={`swatch-circle ${textConfig.color === c ? "selected" : ""}`}
                      style={{ backgroundColor: c }}
                      onClick={() => updateActiveTextProps("color", c)}
                    />
                  ))}
                  <input
                    type="color"
                    value={textConfig.color}
                    onChange={(e) =>
                      updateActiveTextProps("color", e.target.value)
                    }
                    className="native-color-picker"
                  />
                </div>
              </div>
            </div>
          )}

          {(tool === "shape" ||
            (selectedElement && selectedElement.type === "shape")) && (
            <div className="sidebar-section">
              <div className="section-title">
                <span>🔷 Pengaturan Bentuk</span>
                {selectedElement && selectedElement.type === "shape" && (
                  <button
                    className="btn-delete-element"
                    onClick={() => {
                      setElements((prev) =>
                        prev.filter((el) => el.id !== selectedId),
                      );
                      setSelectedId(null);
                    }}
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="prop-row">
                <span className="prop-label">Tebal Garis</span>
                <div className="input-with-stepper">
                  <input
                    type="number"
                    step="0.05"
                    min="0.1"
                    max="5.0"
                    value={shapeConfig.strokeMm}
                    onChange={(e) =>
                      updateActiveShapeProps("strokeMm", Number(e.target.value))
                    }
                  />
                  <span className="input-unit">mm</span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Tekstur Serat</span>
                <div className="slider-value-box">
                  <input
                    type="range"
                    min="0.0"
                    max="1.2"
                    step="0.05"
                    value={shapeConfig.roughness}
                    onChange={(e) =>
                      updateActiveShapeProps(
                        "roughness",
                        Number(e.target.value),
                      )
                    }
                  />
                  <span className="slider-label">
                    {Math.round(shapeConfig.roughness * 100)}%
                  </span>
                </div>
              </div>
              <div className="preset-chip-group">
                {[0.2, 0.35, 0.5, 0.7, 1.0, 1.5].map((sz) => (
                  <button
                    key={sz}
                    className={`preset-chip ${shapeConfig.strokeMm === sz ? "active" : ""}`}
                    onClick={() => updateActiveShapeProps("strokeMm", sz)}
                  >
                    {sz}mm
                  </button>
                ))}
              </div>
              <div className="prop-row">
                <span className="prop-label">Warna Tinta</span>
                <div className="color-swatch-container">
                  {["#16181f", "#192b49", "#1d4ed8", "#dc2626"].map((c) => (
                    <button
                      key={c}
                      className={`swatch-circle ${shapeConfig.color === c ? "selected" : ""}`}
                      style={{ backgroundColor: c }}
                      onClick={() => updateActiveShapeProps("color", c)}
                    />
                  ))}
                  <input
                    type="color"
                    value={shapeConfig.color}
                    onChange={(e) =>
                      updateActiveShapeProps("color", e.target.value)
                    }
                    className="native-color-picker"
                  />
                </div>
              </div>
            </div>
          )}

          {(tool === "pen" ||
            (selectedElement && selectedElement.type === "stroke")) && (
            <div className="sidebar-section">
              <div className="section-title">
                <span>✏️ Format Pulpen</span>
                {selectedElement && selectedElement.type === "stroke" && (
                  <button
                    className="btn-delete-element"
                    onClick={() => {
                      setElements((prev) =>
                        prev.filter((el) => el.id !== selectedId),
                      );
                      setSelectedId(null);
                    }}
                  >
                    Hapus Goresan
                  </button>
                )}
              </div>
              <div className="prop-row">
                <span className="prop-label">Ketebalan</span>
                <div className="input-with-stepper">
                  <input
                    type="number"
                    step="0.05"
                    min="0.1"
                    max="5.0"
                    value={penConfig.strokeMm}
                    onChange={(e) =>
                      updateActiveStrokeProps(
                        "strokeMm",
                        Number(e.target.value),
                      )
                    }
                  />
                  <span className="input-unit">mm</span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Tekstur Serat</span>
                <div className="slider-value-box">
                  <input
                    type="range"
                    min="0.0"
                    max="1.2"
                    step="0.05"
                    value={penConfig.roughness}
                    onChange={(e) =>
                      updateActiveStrokeProps(
                        "roughness",
                        Number(e.target.value),
                      )
                    }
                  />
                  <span className="slider-label">
                    {Math.round(penConfig.roughness * 100)}%
                  </span>
                </div>
              </div>
              <div className="preset-chip-group">
                {[0.2, 0.35, 0.5, 0.7, 1.0].map((sz) => (
                  <button
                    key={sz}
                    className={`preset-chip ${penConfig.strokeMm === sz ? "active" : ""}`}
                    onClick={() => updateActiveStrokeProps("strokeMm", sz)}
                  >
                    {sz}mm
                  </button>
                ))}
              </div>
              <div className="prop-row">
                <span className="prop-label">Warna Tinta</span>
                <div className="color-swatch-container">
                  {[
                    { label: "Hitam Gel", val: "#16181f" },
                    { label: "Biru Pulpen", val: "#192b49" },
                    { label: "Biru Cerah", val: "#1d4ed8" },
                  ].map((c) => (
                    <button
                      key={c.val}
                      className={`swatch-circle ${penConfig.color === c.val ? "selected" : ""}`}
                      style={{ backgroundColor: c.val }}
                      onClick={() => updateActiveStrokeProps("color", c.val)}
                      title={c.label}
                    />
                  ))}
                  <input
                    type="color"
                    value={penConfig.color}
                    onChange={(e) =>
                      updateActiveStrokeProps("color", e.target.value)
                    }
                    className="native-color-picker"
                  />
                </div>
              </div>
            </div>
          )}

          {(tool === "rulerLine" ||
            (selectedElement && selectedElement.type === "line")) && (
            <div className="sidebar-section">
              <div className="section-title">
                <span>📏 Pengaturan Tarik Garis</span>
                {selectedElement && selectedElement.type === "line" && (
                  <button
                    className="btn-delete-element"
                    onClick={() => {
                      setElements((prev) =>
                        prev.filter((el) => el.id !== selectedId),
                      );
                      setSelectedId(null);
                    }}
                  >
                    Hapus Garis
                  </button>
                )}
              </div>
              <div className="prop-row">
                <span className="prop-label">Ketebalan Garis</span>
                <div className="input-with-stepper">
                  <input
                    type="number"
                    step="0.05"
                    min="0.1"
                    max="5.0"
                    value={
                      selectedElement && selectedElement.type === "line"
                        ? Number((selectedElement.size / 5.9).toFixed(2))
                        : lineConfig.strokeMm
                    }
                    onChange={(e) =>
                      updateActiveLineProps("strokeMm", Number(e.target.value))
                    }
                  />
                  <span className="input-unit">mm</span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Tekstur Serat</span>
                <div className="slider-value-box">
                  <input
                    type="range"
                    min="0.0"
                    max="1.2"
                    step="0.05"
                    value={
                      selectedElement && selectedElement.type === "line"
                        ? (selectedElement.roughness ?? lineConfig.roughness)
                        : lineConfig.roughness
                    }
                    onChange={(e) =>
                      updateActiveLineProps("roughness", Number(e.target.value))
                    }
                  />
                </div>
              </div>
              <div className="preset-chip-group">
                {[0.2, 0.35, 0.5, 0.7, 1.0].map((sz) => (
                  <button
                    key={sz}
                    className={`preset-chip ${(selectedElement && selectedElement.type === "line" ? Number((selectedElement.size / 5.9).toFixed(2)) : lineConfig.strokeMm) === sz ? "active" : ""}`}
                    onClick={() => updateActiveLineProps("strokeMm", sz)}
                  >
                    {sz}mm
                  </button>
                ))}
              </div>
              <div className="prop-row">
                <span className="prop-label">Warna Tinta</span>
                <div className="color-swatch-container">
                  {[
                    { label: "Hitam Gel", val: "#16181f" },
                    { label: "Biru Pulpen", val: "#192b49" },
                    { label: "Biru Cerah", val: "#1d4ed8" },
                    { label: "Merah", val: "#dc2626" },
                  ].map((c) => (
                    <button
                      key={c.val}
                      className={`swatch-circle ${currentLineColor === c.val ? "selected" : ""}`}
                      style={{ backgroundColor: c.val }}
                      onClick={() => updateActiveLineProps("color", c.val)}
                      title={c.label}
                    />
                  ))}
                  <input
                    type="color"
                    value={currentLineColor}
                    onChange={(e) =>
                      updateActiveLineProps("color", e.target.value)
                    }
                    className="native-color-picker"
                    title="Pilih warna bebas"
                  />
                </div>
              </div>
            </div>
          )}

          {showPhysicalRuler && (
            <div className="sidebar-section">
              <div className="section-title">📐 Dimensi Penggaris Fisik</div>
              <div className="prop-row">
                <span className="prop-label">Panjang Skala</span>
                <div className="input-with-stepper">
                  <input
                    type="number"
                    min="5"
                    max="40"
                    value={rulerConfig.lengthCm}
                    onChange={(e) =>
                      setRulerConfig({
                        ...rulerConfig,
                        lengthCm: Number(e.target.value),
                      })
                    }
                  />
                  <span className="input-unit">cm</span>
                </div>
              </div>
              <div className="prop-row">
                <span className="prop-label">Sudut Rotasi</span>
                <div className="input-with-stepper">
                  <input
                    type="number"
                    value={Math.round(rulerConfig.angle)}
                    onChange={(e) =>
                      setRulerConfig({
                        ...rulerConfig,
                        angle: Number(e.target.value),
                      })
                    }
                  />
                  <span className="input-unit">°</span>
                </div>
              </div>
              <div className="btn-group-full">
                <button
                  className="sidebar-action-btn"
                  onClick={() => setRulerConfig({ ...rulerConfig, angle: 0 })}
                >
                  Luruskan (0°)
                </button>
                <button
                  className="sidebar-action-btn"
                  onClick={() => setRulerConfig({ ...rulerConfig, angle: 90 })}
                >
                  Tegak (90°)
                </button>
              </div>
            </div>
          )}

          <div className="sidebar-section">
            <div className="section-title">
              <span>📄 Batas Margin Halaman</span>
            </div>
            <div className="prop-row-toggle">
              <span className="prop-label">Tampilkan Margin</span>
              <input
                type="checkbox"
                checked={activePageMargin.showMargin}
                onChange={(e) =>
                  updateActivePageMarginProp("showMargin", e.target.checked)
                }
              />
            </div>
            {activePageMargin.showMargin && (
              <>
                <div className="prop-row">
                  <span className="prop-label">Warna Garis</span>
                  <div className="color-swatch-container">
                    {["#4b5563", "#9ca3af", "#16181f", "#2563eb"].map((c) => (
                      <button
                        key={c}
                        className={`swatch-circle ${activePageMargin.marginColor === c ? "selected" : ""}`}
                        style={{ backgroundColor: c }}
                        onClick={() =>
                          updateActivePageMarginProp("marginColor", c)
                        }
                      />
                    ))}
                    <input
                      type="color"
                      value={activePageMargin.marginColor}
                      onChange={(e) =>
                        updateActivePageMarginProp(
                          "marginColor",
                          e.target.value,
                        )
                      }
                      className="native-color-picker"
                    />
                  </div>
                </div>
                <div className="margin-grid-inputs">
                  <div className="margin-input-col">
                    <span className="sub-label">Kiri</span>
                    <input
                      type="number"
                      step="0.5"
                      value={activePageMargin.marginVals.left}
                      onChange={(e) =>
                        updateActivePageMarginVals("left", e.target.value)
                      }
                    />
                  </div>
                  <div className="margin-input-col">
                    <span className="sub-label">Atas</span>
                    <input
                      type="number"
                      step="0.5"
                      value={activePageMargin.marginVals.top}
                      onChange={(e) =>
                        updateActivePageMarginVals("top", e.target.value)
                      }
                    />
                  </div>
                  <div className="margin-input-col">
                    <span className="sub-label">Kanan</span>
                    <input
                      type="number"
                      step="0.5"
                      value={activePageMargin.marginVals.right}
                      onChange={(e) =>
                        updateActivePageMarginVals("right", e.target.value)
                      }
                    />
                  </div>
                  <div className="margin-input-col">
                    <span className="sub-label">Bawah</span>
                    <input
                      type="number"
                      step="0.5"
                      value={activePageMargin.marginVals.bottom}
                      onChange={(e) =>
                        updateActivePageMarginVals("bottom", e.target.value)
                      }
                    />
                  </div>
                </div>
              </>
            )}
            <div className="prop-row" style={{ marginTop: "10px" }}>
              <span className="prop-label">Grid Bantu</span>
              <div className="input-with-stepper">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="5"
                  value={activePageMargin.gridCm}
                  onChange={(e) =>
                    updateActivePageMarginProp("gridCm", Number(e.target.value))
                  }
                />
                <span className="input-unit">cm</span>
              </div>
            </div>

            <button
              className="btn-apply-all-margin"
              onClick={handleApplyMarginToAllPages}
              title="Salin batas margin ini ke seluruh halaman"
            >
              <span className="btn-apply-icon">📋</span>
              <span className="btn-apply-text">Terapkan ke Semua Halaman</span>
            </button>
          </div>
        </aside>
      </div>

      <input
        type="file"
        ref={canvasImageInputRef}
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleInsertImageToCanvas}
      />

      {/* FLOATING BOTTOM DOCK TOOLBAR */}
      <div
        className={`figma-dock-container ${isSidebarOpen ? "sidebar-open" : ""}`}
      >
        <div className="figma-dock">
          <button
            className={`dock-btn ${tool === "select" ? "active" : ""}`}
            onClick={() => {
              commitActiveTextAndSwitchToSelect();
              setTool("select");
            }}
            title="Kursor (V)"
          >
            <span className="dock-icon">🖱️</span>
            <span className="dock-text">Kursor (V)</span>
          </button>
          <div className="dock-divider" />
          <button
            className={`dock-btn ${tool === "pen" ? "active" : ""}`}
            onClick={() => {
              commitActiveTextAndSwitchToSelect();
              setTool("pen");
              setSelectedId(null);
            }}
            title="Pulpen (P)"
          >
            <span className="dock-icon">✏️</span>
            <span className="dock-text">Pulpen (P)</span>
          </button>
          <button
            className={`dock-btn ${tool === "rulerLine" ? "active" : ""}`}
            onClick={() => {
              commitActiveTextAndSwitchToSelect();
              setTool("rulerLine");
              setSelectedId(null);
            }}
            title="Garis (L)"
          >
            <span className="dock-icon">📏</span>
            <span className="dock-text">Garis (L)</span>
          </button>

          <div className="dock-shape-split-container" ref={shapeMenuRef}>
            <div
              className={`dock-split-button ${tool === "shape" ? "active" : ""}`}
            >
              <button
                className="split-btn-main"
                onClick={() => {
                  commitActiveTextAndSwitchToSelect();
                  setTool("shape");
                  setSelectedId(null);
                  setIsSidebarOpen(true);
                }}
                title={`Bentuk: ${activeShape}`}
              >
                <span className="dock-icon">{getShapeIcon(activeShape)}</span>
                <span className="dock-text">Bentuk</span>
              </button>
              <button
                className={`split-btn-arrow ${isShapeMenuOpen ? "arrow-active" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsShapeMenuOpen(!isShapeMenuOpen);
                }}
              >
                ▲
              </button>
            </div>

            {isShapeMenuOpen && (
              <div className="shape-flyout-menu">
                <button
                  className={`flyout-item ${activeShape === "rectangle" ? "selected" : ""}`}
                  onClick={() => {
                    commitActiveTextAndSwitchToSelect();
                    setActiveShape("rectangle");
                    setTool("shape");
                    setIsShapeMenuOpen(false);
                    setIsSidebarOpen(true);
                  }}
                >
                  <span className="flyout-icon">▭</span>
                  <span>Persegi / Kotak (R)</span>
                </button>
                <button
                  className={`flyout-item ${activeShape === "ellipse" ? "selected" : ""}`}
                  onClick={() => {
                    commitActiveTextAndSwitchToSelect();
                    setActiveShape("ellipse");
                    setTool("shape");
                    setIsShapeMenuOpen(false);
                    setIsSidebarOpen(true);
                  }}
                >
                  <span className="flyout-icon">◯</span>
                  <span>Elips / Lingkaran (O)</span>
                </button>
                <button
                  className={`flyout-item ${activeShape === "arrow" ? "selected" : ""}`}
                  onClick={() => {
                    commitActiveTextAndSwitchToSelect();
                    setActiveShape("arrow");
                    setTool("shape");
                    setIsShapeMenuOpen(false);
                    setIsSidebarOpen(true);
                  }}
                >
                  <span className="flyout-icon">➔</span>
                  <span>Panah Alir</span>
                </button>
                <button
                  className={`flyout-item ${activeShape === "diamond" ? "selected" : ""}`}
                  onClick={() => {
                    commitActiveTextAndSwitchToSelect();
                    setActiveShape("diamond");
                    setTool("shape");
                    setIsShapeMenuOpen(false);
                    setIsSidebarOpen(true);
                  }}
                >
                  <span className="flyout-icon">◇</span>
                  <span>Belah Ketupat</span>
                </button>
                <button
                  className={`flyout-item ${activeShape === "triangle" ? "selected" : ""}`}
                  onClick={() => {
                    commitActiveTextAndSwitchToSelect();
                    setActiveShape("triangle");
                    setTool("shape");
                    setIsShapeMenuOpen(false);
                    setIsSidebarOpen(true);
                  }}
                >
                  <span className="flyout-icon">△</span>
                  <span>Segitiga</span>
                </button>
                <button
                  className={`flyout-item ${activeShape === "star" ? "selected" : ""}`}
                  onClick={() => {
                    commitActiveTextAndSwitchToSelect();
                    setActiveShape("star");
                    setTool("shape");
                    setIsShapeMenuOpen(false);
                    setIsSidebarOpen(true);
                  }}
                >
                  <span className="flyout-icon">★</span>
                  <span>Bintang</span>
                </button>
                <div className="flyout-divider" />
                <button
                  className="flyout-item"
                  onClick={() => {
                    setIsShapeMenuOpen(false);
                    canvasImageInputRef.current?.click();
                  }}
                >
                  <span className="flyout-icon">🖼️</span>
                  <span>Tempatkan Gambar</span>
                </button>
              </div>
            )}
          </div>

          <button
            className={`dock-btn ${tool === "text" ? "active" : ""}`}
            onClick={() => {
              commitActiveTextAndSwitchToSelect();
              setTool("text");
              setSelectedId(null);
            }}
            title="Teks (T)"
          >
            <span className="dock-icon">⌨️</span>
            <span className="dock-text">Teks (T)</span>
          </button>
          <div className="dock-divider" />
          <button
            className={`dock-btn ${showPhysicalRuler ? "active-special" : ""}`}
            onClick={() => setShowPhysicalRuler(!showPhysicalRuler)}
            title="Penggaris (M)"
          >
            <span className="dock-icon">📐</span>
            <span className="dock-text">Penggaris (M)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
