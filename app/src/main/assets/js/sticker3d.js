// Converts gallery PNG/JPG sticker images into real 3D extruded beveled meshes
// Uses alpha/background keying + Moore-Neighbor contour extraction + ExtrudeGeometry

import * as THREE from '../vendor/three.module.min.js';

export function buildSticker3DMesh(imageElement, sideMaterial, options = {}) {
  const depth = options.depth ?? 0.35;
  const bevelSize = options.bevelSize ?? 0.025;
  const bevelThickness = options.bevelThickness ?? 0.025;
  const targetHeight = options.targetHeight ?? 1.9;

  // Step 1: Downsample for fast clean silhouette extraction
  const maxDim = 96;
  const aspect = imageElement.width / Math.max(1, imageElement.height);
  const w = aspect >= 1 ? maxDim : Math.max(24, Math.round(maxDim * aspect));
  const h = aspect >= 1 ? Math.max(24, Math.round(maxDim / aspect)) : maxDim;

  const pad = 3;
  const cw = w + pad * 2;
  const ch = h + pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(imageElement, pad, pad, w, h);

  const imgData = ctx.getImageData(0, 0, cw, ch).data;

  // Check if image already has transparent background
  let hasAlpha = false;
  for (let i = 3; i < imgData.length; i += 16) {
    if (imgData[i] < 200) { hasAlpha = true; break; }
  }

  // Build binary mask
  const mask = new Uint8Array(cw * ch);
  if (hasAlpha) {
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        mask[y * cw + x] = imgData[(y * cw + x) * 4 + 3] > 60 ? 1 : 0;
      }
    }
  } else {
    // Key out corner background color automatically for JPG stickers
    const bgIdx = (pad * cw + pad) * 4;
    const br = imgData[bgIdx], bg = imgData[bgIdx + 1], bb = imgData[bgIdx + 2];
    const thresh = 42;
    for (let y = pad; y < ch - pad; y++) {
      for (let x = pad; x < cw - pad; x++) {
        const idx = (y * cw + x) * 4;
        const dist = Math.hypot(imgData[idx] - br, imgData[idx + 1] - bg, imgData[idx + 2] - bb);
        mask[y * cw + x] = dist > thresh ? 1 : 0;
      }
    }
  }

  // Trace largest connected contour via Moore-Neighbor tracing
  const contour = traceOuterContour(mask, cw, ch);
  const worldH = targetHeight;
  const worldW = worldH * aspect;

  let shape;
  if (contour && contour.length >= 6) {
    const simplified = simplifyDP(contour, 0.9);
    const smoothed = smoothContour(simplified, 2);
    const pts = smoothed.map(p => new THREE.Vector2(
      ((p.x - pad) / w - 0.5) * worldW,
      (0.5 - (p.y - pad) / h) * worldH
    ));
    shape = new THREE.Shape(pts);
  } else {
    // Fallback rounded rectangle card if image fills 100% of frame
    shape = roundedRectShape(worldW, worldH, Math.min(worldW, worldH) * 0.08);
  }

  // Create high-res texture for front face
  const texture = new THREE.Texture(imageElement);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 16
  });

  // Normalize front face UVs so the sticker artwork maps edge-to-edge accurately
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const u = x / worldW + 0.5;
    const v = y / worldH + 0.5;
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;

  // Center extrusion in Z so front cap sits consistently with text
  geo.translate(0, 0, -depth);

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: texture,
    transparent: hasAlpha,
    alphaTest: hasAlpha ? 0.15 : 0,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08
  });

  const mesh = new THREE.Mesh(geo, [frontMat, sideMaterial]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, worldW, worldH };
}

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2, hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function traceOuterContour(mask, w, h) {
  // Find first foreground pixel
  let sx = -1, sy = -1;
  outer:
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (mask[y * w + x] === 1) { sx = x; sy = y; break outer; }
    }
  }
  if (sx === -1) return null;

  const dirs = [
    [1, 0], [1, 1], [0, 1], [-1, 1],
    [-1, 0], [-1, -1], [0, -1], [1, -1]
  ];

  const contour = [];
  let cx = sx, cy = sy;
  let backtrack = 4; // came from left
  const maxSteps = w * h * 2;

  for (let step = 0; step < maxSteps; step++) {
    contour.push({ x: cx, y: cy });
    let found = false;
    for (let i = 1; i <= 8; i++) {
      const dIdx = (backtrack + i) % 8;
      const nx = cx + dirs[dIdx][0];
      const ny = cy + dirs[dIdx][1];
      if (nx >= 0 && nx < w && ny >= 0 && ny < h && mask[ny * w + nx] === 1) {
        cx = nx;
        cy = ny;
        backtrack = (dIdx + 4) % 8;
        found = true;
        break;
      }
    }
    if (!found) break;
    if (cx === sx && cy === sy && contour.length > 4) break;
  }
  return contour;
}

function simplifyDP(points, epsilon) {
  if (points.length <= 4) return points;
  let dmax = 0, index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDist(points[i], points[0], points[end]);
    if (d > dmax) { index = i; dmax = d; }
  }
  if (dmax > epsilon) {
    const r1 = simplifyDP(points.slice(0, index + 1), epsilon);
    const r2 = simplifyDP(points.slice(index), epsilon);
    return r1.slice(0, r1.length - 1).concat(r2);
  }
  return [points[0], points[end]];
}

function perpDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  return Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / len;
}

function smoothContour(pts, iterations) {
  let cur = pts;
  for (let it = 0; it < iterations; it++) {
    const next = [];
    for (let i = 0; i < cur.length; i++) {
      const p0 = cur[(i - 1 + cur.length) % cur.length];
      const p1 = cur[i];
      const p2 = cur[(i + 1) % cur.length];
      next.push({
        x: p0.x * 0.2 + p1.x * 0.6 + p2.x * 0.2,
        y: p0.y * 0.2 + p1.y * 0.6 + p2.y * 0.2
      });
    }
    cur = next;
  }
  return cur;
}
