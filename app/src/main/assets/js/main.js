// Main controller bridging offline Three.js studio, IndexedDB, Undo/Redo, and Android Compose UI

import { FontShaper } from './shaper.js';
import { Mockup3DEngine } from './engine.js';
import { STYLE_PRESETS, SHOWCASE_SCENES, cloneStyle } from './presets.js';
import {
  saveCustomFont,
  getAllCustomFonts,
  deleteCustomFont,
  saveFavoritePreset,
  getAllFavoritePresets,
  deleteFavoritePreset
} from './storage.js';

const BUNDLED_FONTS = [
  { id: 'vazirmatn', name: 'وزیرمتن (Vazirmatn)', url: './fonts/vazirmatn.ttf' },
  { id: 'lalezar', name: 'لاله‌زار (Lalezar)', url: './fonts/lalezar.ttf' },
  { id: 'noto_nastaliq', name: 'نستعلیق (Noto Nastaliq)', url: './fonts/noto_nastaliq_urdu.ttf' },
  { id: 'aref_ruqaa', name: 'عارف رقعه (Aref Ruqaa)', url: './fonts/aref_ruqaa.ttf' },
  { id: 'merriweather', name: 'سریف کلاسیک (Serif)', url: './fonts/merriweather_bold.ttf' }
];

let shaper = null;
let engine = null;

let state = {
  layers: [],
  selectedLayerId: null,
  activePresetId: 'black_cream',
  bg: {
    type: 'gradient_silver',
    solidColor: '#cfd1d6',
    topColor: '#fafafa',
    bottomColor: '#868890',
    imageDataUrl: null,
    imageBlur: 0,
    reflectionOpacity: 0.12,
    shadowOpacity: 0.62,
    shadowRadius: 3.6,
    shadowColor: '#0c0d10',
    bloomOpacity: 0.0,
    bloomColor: '#e0a81c'
  },
  light: { azimuth: -40, elevation: 52, intensity: 2.65 },
  camera: { preset: 'chrome_low_left', tilt: 56, yaw: -35, fov: 45, zoom: 7.4 },
  interactionMode: 'orbit'
};

let favorites = [];
let history = [];
let historyIndex = -1;
const MAX_HISTORY = 35;

function cloneState() {
  return JSON.parse(JSON.stringify(state));
}

function pushHistory() {
  const snap = cloneState();
  if (historyIndex < history.length - 1) {
    history = history.slice(0, historyIndex + 1);
  }
  history.push(snap);
  if (history.length > MAX_HISTORY) history.shift();
  else historyIndex++;
  notifyAndroidState();
}

function notifyAndroid(method, payload) {
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge[method] === 'function') {
      window.AndroidBridge[method](typeof payload === 'string' ? payload : JSON.stringify(payload));
    }
  } catch (e) {
    console.warn('AndroidBridge error:', method, e);
  }
}

function notifyAndroidState() {
  const summary = {
    layers: state.layers.map(l => ({
      ...l,
      imageDataUrl: l.imageDataUrl ? '[IMAGE]' : undefined
    })),
    selectedLayerId: state.selectedLayerId,
    activePresetId: state.activePresetId,
    bg: { ...state.bg, imageDataUrl: state.bg.imageDataUrl ? '[IMAGE]' : null },
    light: state.light,
    camera: state.camera,
    interactionMode: state.interactionMode,
    canUndo: historyIndex > 0,
    canRedo: historyIndex < history.length - 1,
    fonts: shaper ? shaper.listFonts() : [],
    favorites
  };
  notifyAndroid('onStateChanged', summary);
}

function renderAll() {
  if (!engine) return;
  engine.setBackground(state.bg);
  engine.setLight(state.light.azimuth, state.light.elevation, state.light.intensity);
  engine.syncLayers(state.layers, state.selectedLayerId);
  notifyAndroidState();
}

function getSelectedLayer() {
  return state.layers.find(l => l.id === state.selectedLayerId) || state.layers[0] || null;
}

// Public API invoked from Kotlin WebView.evaluateJavascript(...)
window.MockupAPI = {
  isReady() {
    return Boolean(window.__engineReady && engine && shaper);
  },

  loadShowcase(sceneKey) {
    const sc = SHOWCASE_SCENES[sceneKey];
    if (!sc || !engine) return;
    state.layers = JSON.parse(JSON.stringify(sc.layers));
    state.selectedLayerId = state.layers[0]?.id || null;
    state.activePresetId = sc.presetId;
    const p = STYLE_PRESETS[sc.presetId];
    if (p) {
      state.bg = {
        ...state.bg,
        type: p.bgType,
        topColor: p.bgTop,
        bottomColor: p.bgBottom,
        solidColor: p.bgColor,
        reflectionOpacity: p.reflectionOpacity,
        shadowOpacity: p.shadowOpacity,
        shadowRadius: p.shadowRadius ?? 5.0,
        shadowColor: p.shadowColor ?? '#1b1611',
        bloomOpacity: p.bloomOpacity ?? 0.0,
        bloomColor: p.bloomColor ?? '#e0a81c'
      };
      if (p.light) {
        state.light = { ...p.light };
      }
    }
    state.camera.preset = sc.cameraPreset || (p && p.cameraPreset) || 'cream_perspective';
    engine.setCameraPreset(state.camera.preset);
    pushHistory();
    renderAll();
    engine.fitCameraToWidth(0.70);
  },

  addTextLayer(text) {
    if (!engine) return;
    const id = 'txt_' + Date.now();
    const baseStyle = STYLE_PRESETS[state.activePresetId] || STYLE_PRESETS.black_cream;
    const offsetZ = (state.layers.length % 4) * 0.55 - 0.3;
    const layer = {
      id,
      type: 'text',
      text: text || 'متن جدید',
      fontId: 'lalezar',
      fontSize: 1.9,
      lineSpacing: 1.22,
      align: 'center',
      posX: 0,
      posY: 0,
      posZ: offsetZ,
      scale: 1.0,
      rotX: -Math.PI * 0.5,
      rotY: 0,
      rotZ: 0,
      visible: true,
      ...cloneStyle(baseStyle)
    };
    state.layers.push(layer);
    state.selectedLayerId = id;
    pushHistory();
    renderAll();
  },

  addStickerLayer(dataUrl) {
    if (!engine) return;
    const id = 'stk_' + Date.now();
    const baseStyle = STYLE_PRESETS[state.activePresetId] || STYLE_PRESETS.black_cream;
    const layer = {
      id,
      type: 'sticker',
      text: 'استیکر سه‌بعدی',
      imageDataUrl: dataUrl,
      fontSize: 2.0,
      posX: 0,
      posY: 0,
      posZ: -0.9,
      scale: 1.0,
      rotX: -Math.PI * 0.5,
      rotY: 0,
      rotZ: 0,
      visible: true,
      ...cloneStyle(baseStyle)
    };
    state.layers.push(layer);
    state.selectedLayerId = id;
    pushHistory();
    renderAll();
  },

  selectLayer(id) {
    if (state.layers.some(l => l.id === id)) {
      state.selectedLayerId = id;
      notifyAndroidState();
    }
  },

  deleteLayer(id) {
    if (state.layers.length <= 1) return;
    state.layers = state.layers.filter(l => l.id !== id);
    if (state.selectedLayerId === id) {
      state.selectedLayerId = state.layers[0]?.id || null;
    }
    pushHistory();
    renderAll();
  },

  duplicateLayer(id) {
    const orig = state.layers.find(l => l.id === id);
    if (!orig) return;
    const copy = JSON.parse(JSON.stringify(orig));
    copy.id = (orig.type === 'sticker' ? 'stk_' : 'txt_') + Date.now();
    copy.posZ = (orig.posZ || 0) + 0.8;
    state.layers.push(copy);
    state.selectedLayerId = copy.id;
    pushHistory();
    renderAll();
  },

  toggleLayerVisibility(id) {
    const l = state.layers.find(x => x.id === id);
    if (!l) return;
    l.visible = l.visible === false ? true : false;
    pushHistory();
    renderAll();
  },

  updateSelectedLayer(patch, commitHistory = true) {
    if (!engine) return;
    let l = getSelectedLayer();
    if (!l) {
      if (patch && typeof patch.text === 'string') {
        this.addTextLayer(patch.text);
      }
      return;
    }
    Object.assign(l, patch);
    if (commitHistory) pushHistory();
    engine.syncLayers(state.layers, state.selectedLayerId);
    notifyAndroidState();
  },

  applyStylePreset(presetId, applyBg = true) {
    if (!engine) return;
    const p = STYLE_PRESETS[presetId] || favorites.find(f => f.id === presetId)?.style;
    if (!p) return;
    state.activePresetId = presetId;
    // Apply preset style to all visible layers so multi-layer text matches cohesively!
    state.layers.forEach(l => Object.assign(l, cloneStyle(p)));
    if (applyBg && p.bgType) {
      state.bg = {
        ...state.bg,
        type: p.bgType,
        solidColor: p.bgColor ?? state.bg.solidColor,
        topColor: p.bgTop ?? state.bg.topColor,
        bottomColor: p.bgBottom ?? state.bg.bottomColor,
        reflectionOpacity: p.reflectionOpacity ?? state.bg.reflectionOpacity,
        shadowOpacity: p.shadowOpacity ?? state.bg.shadowOpacity,
        shadowRadius: p.shadowRadius ?? state.bg.shadowRadius,
        shadowColor: p.shadowColor ?? state.bg.shadowColor,
        bloomOpacity: p.bloomOpacity ?? 0.0,
        bloomColor: p.bloomColor ?? '#e0a81c'
      };
    }
    if (p.light) {
      state.light = { ...p.light };
    }
    if (p.cameraPreset) {
      state.camera.preset = p.cameraPreset;
      engine.setCameraPreset(p.cameraPreset);
    }
    pushHistory();
    renderAll();
    engine.fitCameraToWidth(0.70);
  },

  applyStyleToAll(presetId) {
    if (!engine) return;
    const p = STYLE_PRESETS[presetId] || favorites.find(f => f.id === presetId)?.style;
    if (!p) return;
    state.activePresetId = presetId;
    state.layers.forEach(l => Object.assign(l, cloneStyle(p)));
    if (p.bgType) {
      state.bg = {
        ...state.bg,
        type: p.bgType,
        solidColor: p.bgColor ?? state.bg.solidColor,
        topColor: p.bgTop ?? state.bg.topColor,
        bottomColor: p.bgBottom ?? state.bg.bottomColor,
        reflectionOpacity: p.reflectionOpacity ?? state.bg.reflectionOpacity,
        shadowOpacity: p.shadowOpacity ?? state.bg.shadowOpacity
      };
    }
    pushHistory();
    renderAll();
  },

  async saveCurrentAsFavorite(name) {
    const l = getSelectedLayer();
    if (!l) return;
    const preset = {
      id: 'fav_' + Date.now(),
      name: name || 'سبک محبوب',
      style: {
        ...cloneStyle(l),
        bgType: state.bg.type,
        bgColor: state.bg.solidColor,
        bgTop: state.bg.topColor,
        bgBottom: state.bg.bottomColor,
        reflectionOpacity: state.bg.reflectionOpacity,
        shadowOpacity: state.bg.shadowOpacity
      }
    };
    await saveFavoritePreset(preset);
    favorites = await getAllFavoritePresets();
    notifyAndroidState();
  },

  async deleteFavorite(id) {
    await deleteFavoritePreset(id);
    favorites = await getAllFavoritePresets();
    notifyAndroidState();
  },

  setBackground(bgPatch, commitHistory = true) {
    if (!engine) return;
    state.bg = { ...state.bg, ...bgPatch };
    if (commitHistory) pushHistory();
    engine.setBackground(state.bg);
    notifyAndroidState();
  },

  setLight(lightPatch) {
    if (!engine) return;
    state.light = { ...state.light, ...lightPatch };
    engine.setLight(state.light.azimuth, state.light.elevation, state.light.intensity);
    notifyAndroidState();
  },

  setCameraPreset(presetId) {
    if (!engine) return;
    state.camera.preset = presetId;
    engine.setCameraPreset(presetId);
    notifyAndroidState();
  },

  setCameraParams(params) {
    if (!engine) return;
    if (params.tiltDeg !== undefined) state.camera.tilt = params.tiltDeg;
    if (params.yawDeg !== undefined) state.camera.yaw = params.yawDeg;
    if (params.fov !== undefined) state.camera.fov = params.fov;
    if (params.zoom !== undefined) state.camera.zoom = params.zoom;
    engine.setCameraParams(params);
    notifyAndroidState();
  },

  setInteractionMode(mode) {
    if (!engine) return;
    state.interactionMode = mode;
    engine.setInteractionMode(mode);
    notifyAndroidState();
  },

  async importFontBase64(name, base64Data) {
    try {
      const bin = atob(base64Data);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const id = 'usr_' + Date.now();
      shaper.registerFontBuffer(id, name, bytes.buffer, true);
      await saveCustomFont(id, name, bytes.buffer);
      const sel = getSelectedLayer();
      if (sel && sel.type === 'text') sel.fontId = id;
      pushHistory();
      renderAll();
      notifyAndroid('onFontImported', { id, name, ok: true });
    } catch (e) {
      console.error('Font import error:', e);
      notifyAndroid('onFontImported', { ok: false, error: String(e) });
    }
  },

  async removeCustomFont(id) {
    await deleteCustomFont(id);
    shaper.removeFont(id);
    state.layers.forEach(l => {
      if (l.fontId === id) l.fontId = 'vazirmatn';
    });
    renderAll();
  },

  undo() {
    if (!engine || historyIndex <= 0) return;
    historyIndex--;
    state = JSON.parse(JSON.stringify(history[historyIndex]));
    renderAll();
  },

  redo() {
    if (!engine || historyIndex >= history.length - 1) return;
    historyIndex++;
    state = JSON.parse(JSON.stringify(history[historyIndex]));
    renderAll();
  },

  // Chunked high-res export to avoid Android JavascriptInterface string size limits on 3000px PNG/JPG
  async exportHighRes(width, height, format, transparent, shareAfter) {
    try {
      if (!engine) throw new Error('موتور سه‌بعدی هنوز آماده نیست');
      const dataUrl = await engine.exportImage({ width, height, format, transparent });
      const commaIdx = dataUrl.indexOf(',');
      const b64 = commaIdx >= 0 ? dataUrl.substring(commaIdx + 1) : dataUrl;

      if (window.AndroidBridge && typeof window.AndroidBridge.beginExport === 'function') {
        const CHUNK_SIZE = 200000;
        window.AndroidBridge.beginExport(format, width, height, Boolean(shareAfter));
        for (let i = 0; i < b64.length; i += CHUNK_SIZE) {
          window.AndroidBridge.appendExportChunk(b64.substring(i, i + CHUNK_SIZE));
        }
        window.AndroidBridge.finishExport();
      } else {
        notifyAndroid('onExportReady', JSON.stringify({
          dataUrl,
          format,
          width,
          height,
          shareAfter: Boolean(shareAfter)
        }));
      }
    } catch (e) {
      console.error('Export error:', e);
      try { window.AndroidBridge?.cancelExport?.(); } catch (_) {}
      notifyAndroid('onExportError', String(e && e.message ? e.message : e));
    }
  }
};

function setBootStatus(msg) {
  const txt = document.getElementById('boot-text');
  if (txt) txt.textContent = msg;
}

async function boot() {
  window.__engineReady = false;
  const bootOverlay = document.getElementById('boot-overlay');
  let stage = 'init';
  try {
    stage = 'check_libs';
    if (!window.opentype || typeof window.opentype.parse !== 'function') {
      throw new Error('کتابخانه opentype.js بارگذاری نشد');
    }
    if (typeof window.hbjs !== 'function') {
      throw new Error('کتابخانه hbjs.js بارگذاری نشد');
    }

    stage = 'harfbuzz_wasm';
    setBootStatus('در حال بارگذاری HarfBuzz WASM...');
    console.log('BOOT: init HarfBuzz WASM');
    shaper = new FontShaper();
    await shaper.init();

    stage = 'fonts';
    setBootStatus('در حال بارگذاری فونت‌های فارسی...');
    console.log('BOOT: loading bundled fonts');
    const fontResults = await Promise.all(BUNDLED_FONTS.map(f =>
      shaper.registerFontFromUrl(f.id, f.name, f.url, false)
        .then(() => ({ id: f.id, ok: true }))
        .catch(err => {
          console.warn('Font load skip:', f.id, err);
          return { id: f.id, ok: false, err: String(err) };
        })
    ));
    const loadedCount = fontResults.filter(r => r.ok).length;
    console.log('BOOT: fonts loaded:', loadedCount, '/', BUNDLED_FONTS.length);
    if (loadedCount === 0) {
      throw new Error('هیچ فونتی از assets/fonts/ بارگذاری نشد');
    }

    stage = 'indexeddb';
    try {
      const savedFonts = await getAllCustomFonts();
      for (const sf of savedFonts) {
        try {
          shaper.registerFontBuffer(sf.id, sf.name, sf.data, true);
        } catch (err) {
          console.warn('Custom font restore error:', err);
        }
      }
      favorites = await getAllFavoritePresets();
    } catch (e) {
      console.warn('IndexedDB unavailable:', e);
    }

    stage = 'webgl_engine';
    setBootStatus('در حال ساخت صحنه سه‌بعدی...');
    console.log('BOOT: creating Mockup3DEngine');
    const canvas = document.getElementById('gl-canvas');
    if (!canvas) throw new Error('عنصر canvas پیدا نشد');

    engine = new Mockup3DEngine(canvas, shaper, {
      onSelectLayer: (id) => {
        state.selectedLayerId = id;
        notifyAndroidState();
      },
      onLayerMoveEnd: (id, x, z) => {
        const l = state.layers.find(it => it.id === id);
        if (l) {
          l.posX = x;
          l.posZ = z;
          pushHistory();
        }
      },
      onLayerTransform: (id, { scaleDelta }) => {
        const l = state.layers.find(it => it.id === id);
        if (l && scaleDelta) {
          l.scale = Math.max(0.25, Math.min(3.2, (l.scale || 1) * scaleDelta));
          engine.syncLayers(state.layers, state.selectedLayerId);
        }
      },
      onEyedropperPick: (hex) => {
        state.interactionMode = 'orbit';
        notifyAndroid('onEyedropperColor', hex);
        notifyAndroidState();
      }
    });

    stage = 'showcase';
    console.log('BOOT: loading default showcase فوتوجی (black_chrome)');
    window.MockupAPI.loadShowcase('fotoji');
    window.__engineReady = true;
    console.log('BOOT: READY');
    if (bootOverlay) bootOverlay.classList.add('hidden');
  } catch (err) {
    console.error('BOOT_FAILED at stage [' + stage + ']:', err);
    const detail = '[' + stage + '] ' + (err && (err.stack || err.message) ? (err.stack || err.message) : String(err));
    if (typeof window.__showEngineError === 'function') {
      window.__showEngineError('خطا در راه‌اندازی موتور سه‌بعدی', detail);
    }
  }
}

boot();
