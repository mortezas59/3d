// Real Persian/Arabic/English text shaper using HarfBuzz (hb.wasm) + opentype.js
// Builds clean, winding-order-safe THREE.Shape[] for THREE.ExtrudeGeometry

import * as THREE from '../vendor/three.module.min.js';

export class FontShaper {
  constructor() {
    this.hb = null;
    this.fonts = new Map(); // id -> { id, name, isCustom, buffer, otFont, hbBlob, hbFace, hbFont }
    this.fallbackLatinId = 'merriweather';
    this.fallbackPersianId = 'vazirmatn';
  }

  async init() {
    const res = await fetch('./vendor/hb.wasm');
    const wasmBytes = await res.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(wasmBytes);
    this.hb = window.hbjs(instance);
  }

  async registerFontFromUrl(id, name, url, isCustom = false) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Font fetch failed: ${url}`);
    const buffer = await res.arrayBuffer();
    return this.registerFontBuffer(id, name, buffer, isCustom);
  }

  registerFontBuffer(id, name, arrayBuffer, isCustom = false) {
    const cleanBuf = arrayBuffer.slice(0);
    const u8 = new Uint8Array(cleanBuf);
    const otFont = window.opentype.parse(cleanBuf.slice(0));
    const hbBlob = this.hb.createBlob(u8);
    const hbFace = this.hb.createFace(hbBlob, 0);
    const hbFont = this.hb.createFont(hbFace);
    const entry = { id, name, isCustom, buffer: cleanBuf, otFont, hbBlob, hbFace, hbFont };
    this.fonts.set(id, entry);
    return entry;
  }

  removeFont(id) {
    const entry = this.fonts.get(id);
    if (!entry) return;
    try {
      entry.hbFont?.destroy();
      entry.hbFace?.destroy();
      entry.hbBlob?.destroy();
    } catch (_) {}
    this.fonts.delete(id);
  }

  getFontEntry(id) {
    return this.fonts.get(id) || this.fonts.get(this.fallbackPersianId) || this.fonts.values().next().value;
  }

  listFonts() {
    return Array.from(this.fonts.values()).map(({ id, name, isCustom }) => ({ id, name, isCustom }));
  }

  // Detect if a single character is Arabic/Persian script
  isArabicChar(ch) {
    const cp = ch.codePointAt(0);
    return (
      (cp >= 0x0600 && cp <= 0x06FF) ||
      (cp >= 0x0750 && cp <= 0x077F) ||
      (cp >= 0x08A0 && cp <= 0x08FF) ||
      (cp >= 0xFB50 && cp <= 0xFDFF) ||
      (cp >= 0xFE70 && cp <= 0xFEFF) ||
      cp === 0x200C || // ZWNJ (نیم‌فاصله)
      cp === 0x200D    // ZWJ
    );
  }

  isHeartChar(ch) {
    const cp = ch.codePointAt(0);
    return cp === 0x2665 || cp === 0x2764 || cp === 0x2661 || cp === 0x1F497 || cp === 0x1F496 || cp === 0x1F5A4 || cp === 0x1F9E1;
  }

  isNeutralChar(ch) {
    return ch === ' ' || ch === '\t' || ch === '!' || ch === '?' || ch === '.' || ch === ',' || ch === '-' || ch === ':' || ch === '\uFE0F';
  }

  hasArabicText(text) {
    for (const ch of text) {
      if (this.isArabicChar(ch)) return true;
    }
    return false;
  }

  // Strip variation selector U+FE0F attached to hearts
  tokenizeLine(line) {
    const tokens = [];
    const chars = Array.from(line);
    const baseIsRtl = this.hasArabicText(line);
    let cur = '';
    let curType = null;

    const flush = () => {
      if (cur.length > 0 && curType) {
        tokens.push({ type: curType, text: cur });
        cur = '';
      }
    };

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === '\uFE0F') continue;
      if (this.isHeartChar(ch)) {
        flush();
        tokens.push({ type: 'heart', text: ch });
        curType = null;
        continue;
      }
      let nextType;
      if (this.isArabicChar(ch)) {
        nextType = 'rtl';
      } else if (this.isNeutralChar(ch)) {
        nextType = curType || (baseIsRtl ? 'rtl' : 'ltr');
      } else {
        nextType = 'ltr';
      }
      if (nextType !== curType) {
        flush();
        curType = nextType;
      }
      cur += ch;
    }
    flush();

    // Reorder runs visually if line base direction is RTL
    if (baseIsRtl && tokens.length > 1) {
      tokens.reverse();
    }
    return { tokens, baseIsRtl };
  }

  // Shape a single text run with HarfBuzz (handles Persian joining, ligatures, dots, final ی)
  shapeRun(fontEntry, text, isRtl, fontSize) {
    const otFont = fontEntry.otFont;
    const upem = otFont.unitsPerEm || 1000;
    const scale = fontSize / upem;

    // Fallback check for Latin characters missing in Persian-only fonts (e.g. Noto Nastaliq Urdu)
    let activeEntry = fontEntry;
    if (!isRtl && text.trim().length > 0) {
      const firstPrintable = Array.from(text).find(c => c.trim().length > 0);
      if (firstPrintable) {
        const gIdx = otFont.charToGlyphIndex(firstPrintable);
        if (!gIdx || gIdx === 0) {
          const fb = this.fonts.get(this.fallbackLatinId) || this.fonts.get(this.fallbackPersianId);
          if (fb) activeEntry = fb;
        }
      }
    }

    const activeOt = activeEntry.otFont;
    const activeScale = fontSize / (activeOt.unitsPerEm || 1000);

    const buffer = this.hb.createBuffer();
    buffer.addText(text);
    buffer.setDirection(isRtl ? 'rtl' : 'ltr');
    buffer.setScript(isRtl ? 'Arab' : 'Latn');
    buffer.setLanguage(isRtl ? 'fa' : 'en');
    this.hb.shape(activeEntry.hbFont, buffer);
    const shaped = buffer.json();
    buffer.destroy();

    const glyphsOut = [];
    let cursorX = 0;
    let cursorY = 0;

    for (let i = 0; i < shaped.length; i++) {
      const item = shaped[i];
      const glyphIndex = item.g;
      const ax = (item.ax || 0) * activeScale;
      const ay = (item.ay || 0) * activeScale;
      const dx = (item.dx || 0) * activeScale;
      const dy = (item.dy || 0) * activeScale;

      const glyph = activeOt.glyphs.get(glyphIndex);
      if (glyph) {
        const path = glyph.getPath(0, 0, fontSize);
        if (path && path.commands && path.commands.length > 0) {
          // IMPORTANT: Never skip any glyph (such as final ی in مرتضی جان)
          const shapes = commandsToShapes(path.commands, true);
          if (shapes.length > 0) {
            glyphsOut.push({
              shapes,
              x: cursorX + dx,
              y: cursorY + dy
            });
          }
        }
      }
      cursorX += ax;
      cursorY += ay;
    }

    return { glyphs: glyphsOut, advanceX: cursorX };
  }

  // Create a crisp, balanced 3D Heart THREE.Shape (matches the glossy red heart in I ♥ 3D photo)
  createHeartShapes(size) {
    const s = size * 0.96;
    const w = s * 0.56;
    const h = s * 0.88;
    const shape = new THREE.Shape();
    shape.moveTo(0, -h * 0.08);
    shape.bezierCurveTo(-w * 0.14, h * 0.18, -w * 0.62, h * 0.52, -w * 0.96, h * 0.50);
    shape.bezierCurveTo(-w * 1.18, h * 0.48, -w * 1.24, h * 0.16, -w * 1.10, -h * 0.08);
    shape.bezierCurveTo(-w * 0.92, -h * 0.40, -w * 0.44, -h * 0.66, 0, -h * 0.96);
    shape.bezierCurveTo(w * 0.44, -h * 0.66, w * 0.92, -h * 0.40, w * 1.10, -h * 0.08);
    shape.bezierCurveTo(w * 1.24, h * 0.16, w * 1.18, h * 0.48, w * 0.96, h * 0.50);
    shape.bezierCurveTo(w * 0.62, h * 0.52, w * 0.14, h * 0.18, 0, -h * 0.08);

    // Build heart centered vertically around baseline midpoint
    const pts = shape.getPoints(48);
    let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const centeredPts = pts.map(p => new THREE.Vector2(p.x - cx, p.y - cy));
    const finalShape = new THREE.Shape(centeredPts);
    return {
      shapes: [finalShape],
      width: maxX - minX,
      height: maxY - minY
    };
  }

  // Build full multi-line layout (returns glyph descriptors + heart descriptors + bounding metrics)
  buildLayout(text, fontId, fontSize = 1.6, lineSpacing = 1.25, align = 'center') {
    const fontEntry = this.getFontEntry(fontId);
    const lines = String(text || '').split(/\r?\n/);
    const laidOutLines = [];

    for (let li = 0; li < lines.length; li++) {
      const lineStr = lines[li];
      const { tokens } = this.tokenizeLine(lineStr);
      const lineGlyphs = [];
      const lineHearts = [];
      let penX = 0;

      for (const tok of tokens) {
        if (tok.type === 'heart') {
          const hSize = fontSize * 0.88;
          const hData = this.createHeartShapes(hSize);
          const pad = fontSize * 0.12;
          lineHearts.push({
            shapes: hData.shapes,
            x: penX + pad + hData.width * 0.5,
            y: fontSize * 0.36
          });
          penX += hData.width + pad * 2;
        } else {
          const run = this.shapeRun(fontEntry, tok.text, tok.type === 'rtl', fontSize);
          for (const g of run.glyphs) {
            lineGlyphs.push({
              shapes: g.shapes,
              x: penX + g.x,
              y: g.y
            });
          }
          penX += run.advanceX;
        }
      }

      laidOutLines.push({
        glyphs: lineGlyphs,
        hearts: lineHearts,
        width: penX
      });
    }

    const maxWidth = laidOutLines.reduce((m, l) => Math.max(m, l.width), 0.1);
    const totalHeight = (lines.length - 1) * fontSize * lineSpacing;

    const allGlyphs = [];
    const allHearts = [];

    for (let li = 0; li < laidOutLines.length; li++) {
      const line = laidOutLines[li];
      let offsetX = 0;
      if (align === 'center') offsetX = -line.width * 0.5;
      else if (align === 'right') offsetX = maxWidth * 0.5 - line.width;
      else offsetX = -maxWidth * 0.5;

      const offsetY = (totalHeight * 0.5) - li * fontSize * lineSpacing;

      for (const g of line.glyphs) {
        allGlyphs.push({ shapes: g.shapes, x: g.x + offsetX, y: g.y + offsetY });
      }
      for (const h of line.hearts) {
        allHearts.push({ shapes: h.shapes, x: h.x + offsetX, y: h.y + offsetY });
      }
    }

    return { glyphs: allGlyphs, hearts: allHearts, width: maxWidth, height: totalHeight + fontSize };
  }
}

// Convert opentype.js commands into clean THREE.Shape[] with exact hole nesting
function commandsToShapes(commands, flipY = true) {
  const contours = [];
  let current = [];
  let penX = 0;
  let penY = 0;

  const yMul = flipY ? -1 : 1;

  const pushCurrent = () => {
    if (current.length >= 3) {
      const deduped = [];
      for (let i = 0; i < current.length; i++) {
        const p = current[i];
        const prev = deduped[deduped.length - 1];
        if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.0005) {
          deduped.push(p);
        }
      }
      if (deduped.length >= 3) {
        const first = deduped[0];
        const last = deduped[deduped.length - 1];
        if (Math.hypot(first.x - last.x, first.y - last.y) <= 0.0005) {
          deduped.pop();
        }
      }
      if (deduped.length >= 3) {
        contours.push(deduped);
      }
    }
    current = [];
  };

  for (let i = 0; i < commands.length; i++) {
    const cmd = commands[i];
    if (cmd.type === 'M') {
      pushCurrent();
      penX = cmd.x;
      penY = cmd.y * yMul;
      current.push(new THREE.Vector2(penX, penY));
    } else if (cmd.type === 'L') {
      penX = cmd.x;
      penY = cmd.y * yMul;
      current.push(new THREE.Vector2(penX, penY));
    } else if (cmd.type === 'Q') {
      const x0 = penX, y0 = penY;
      const cx = cmd.x1, cy = cmd.y1 * yMul;
      const x1 = cmd.x, y1 = cmd.y * yMul;
      const steps = estimateQuadSteps(x0, y0, cx, cy, x1, y1);
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const mt = 1 - t;
        const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
        const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
        current.push(new THREE.Vector2(x, y));
      }
      penX = x1;
      penY = y1;
    } else if (cmd.type === 'C') {
      const x0 = penX, y0 = penY;
      const c1x = cmd.x1, c1y = cmd.y1 * yMul;
      const c2x = cmd.x2, c2y = cmd.y2 * yMul;
      const x1 = cmd.x, y1 = cmd.y * yMul;
      const steps = estimateCubicSteps(x0, y0, c1x, c1y, c2x, c2y, x1, y1);
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const mt = 1 - t;
        const x = mt * mt * mt * x0 + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * x1;
        const y = mt * mt * mt * y0 + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * y1;
        current.push(new THREE.Vector2(x, y));
      }
      penX = x1;
      penY = y1;
    } else if (cmd.type === 'Z') {
      pushCurrent();
    }
  }
  pushCurrent();

  if (contours.length === 0) return [];

  // Compute signed area and bounding box
  const metas = contours.map((pts, idx) => {
    const area = signedArea(pts);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return { idx, pts, area, absArea: Math.abs(area), minX, maxX, minY, maxY, parent: -1, depth: 0 };
  }).filter(m => m.absArea > 0.00002);

  if (metas.length === 0) return [];

  // Sort largest area first so parent contours are found cleanly
  metas.sort((a, b) => b.absArea - a.absArea);

  for (let i = 0; i < metas.length; i++) {
    const child = metas[i];
    const testPt = child.pts[0];
    let bestParent = -1;
    for (let j = i - 1; j >= 0; j--) {
      const cand = metas[j];
      if (
        testPt.x >= cand.minX && testPt.x <= cand.maxX &&
        testPt.y >= cand.minY && testPt.y <= cand.maxY &&
        pointInPolygon(testPt, cand.pts)
      ) {
        bestParent = j;
        break;
      }
    }
    if (bestParent !== -1) {
      child.parent = bestParent;
      child.depth = metas[bestParent].depth + 1;
    }
  }

  const shapesMap = new Map();
  for (let i = 0; i < metas.length; i++) {
    const m = metas[i];
    if (m.depth % 2 === 0) {
      // Ensure CCW winding for outer shape
      const pts = m.area < 0 ? [...m.pts].reverse() : m.pts;
      shapesMap.set(i, new THREE.Shape(pts));
    }
  }

  for (let i = 0; i < metas.length; i++) {
    const m = metas[i];
    if (m.depth % 2 === 1 && m.parent !== -1) {
      const parentShape = shapesMap.get(m.parent);
      if (parentShape) {
        // Ensure CW winding for hole
        const pts = m.area > 0 ? [...m.pts].reverse() : m.pts;
        parentShape.holes.push(new THREE.Path(pts));
      }
    }
  }

  return Array.from(shapesMap.values());
}

// Create an expanded offset version of THREE.Shape[] for crisp 3D outline border around letters
export function offsetShapes(shapes, amount) {
  if (!amount || amount <= 0.0005) return shapes;
  return shapes.map(shape => {
    const outer = shape.getPoints(32);
    const expandedOuter = offsetPolygon(outer, amount, true);
    const newShape = new THREE.Shape(expandedOuter);
    // Keep slightly shrunk holes so counters stay clean
    if (shape.holes && shape.holes.length > 0) {
      for (const hole of shape.holes) {
        const hPts = hole.getPoints(24);
        const shrunk = offsetPolygon(hPts, amount * 0.55, false);
        if (Math.abs(signedArea(shrunk)) > 0.0005) {
          newShape.holes.push(new THREE.Path(shrunk));
        }
      }
    }
    return newShape;
  });
}

function offsetPolygon(pts, dist, isOuter) {
  const n = pts.length;
  if (n < 3) return pts;
  const closed = Math.hypot(pts[0].x - pts[n - 1].x, pts[0].y - pts[n - 1].y) < 0.0001
    ? pts.slice(0, n - 1)
    : pts.slice();
  const len = closed.length;
  if (len < 3) return pts;

  const area = signedArea(closed);
  // CCW outer normal points right of edge (dy, -dx)
  const sign = (area >= 0 ? 1 : -1) * (isOuter ? 1 : -1);

  const out = [];
  for (let i = 0; i < len; i++) {
    const prev = closed[(i - 1 + len) % len];
    const curr = closed[i];
    const next = closed[(i + 1) % len];

    let dx1 = curr.x - prev.x, dy1 = curr.y - prev.y;
    const l1 = Math.hypot(dx1, dy1) || 1;
    dx1 /= l1; dy1 /= l1;

    let dx2 = next.x - curr.x, dy2 = next.y - curr.y;
    const l2 = Math.hypot(dx2, dy2) || 1;
    dx2 /= l2; dy2 /= l2;

    const n1x = dy1 * sign, n1y = -dx1 * sign;
    const n2x = dy2 * sign, n2y = -dx2 * sign;

    let bx = n1x + n2x, by = n1y + n2y;
    const bl = Math.hypot(bx, by);
    if (bl < 0.001) {
      out.push(new THREE.Vector2(curr.x + n1x * dist, curr.y + n1y * dist));
    } else {
      bx /= bl; by /= bl;
      const dot = Math.max(0.42, bx * n1x + by * n1y);
      const miter = Math.min(dist / dot, dist * 2.1);
      out.push(new THREE.Vector2(curr.x + bx * miter, curr.y + by * miter));
    }
  }
  return out;
}

function signedArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  }
  return a * -0.5;
}

function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > pt.y) !== (yj > pt.y)) &&
      (pt.x < (xj - xi) * (pt.y - yi) / ((yj - yi) || 1e-10) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function estimateQuadSteps(x0, y0, cx, cy, x1, y1) {
  const len = Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy);
  return Math.max(4, Math.min(12, Math.ceil(len * 18)));
}

function estimateCubicSteps(x0, y0, c1x, c1y, c2x, c2y, x1, y1) {
  const len = Math.hypot(c1x - x0, c1y - y0) + Math.hypot(c2x - c1x, c2y - c1y) + Math.hypot(x1 - c2x, y1 - c2y);
  return Math.max(5, Math.min(16, Math.ceil(len * 18)));
}
