// Core Three.js 3D Mockup Studio Engine
// Uses RoomEnvironment + MeshPhysicalMaterial + ExtrudeGeometry + soft contact shadow + reflection

import * as THREE from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { offsetShapes } from './shaper.js';
import { buildSticker3DMesh } from './sticker3d.js';
import { CAMERA_PRESETS } from './presets.js';

export class Mockup3DEngine {
  constructor(canvas, shaper, callbacks = {}) {
    this.canvas = canvas;
    this.shaper = shaper;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      });
    } catch (e) {
      console.warn('WebGL high-perf fallback:', e);
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'default'
      });
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // High-contrast studio softbox environment map for razor-sharp chrome & gold reflections
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const studioScene = createHighContrastStudioEnv();
      this.envTex = pmrem.fromScene(studioScene, 0.025).texture;
      this.scene.environment = this.envTex;
      pmrem.dispose();
    } catch (e) {
      console.warn('Studio env fallback:', e);
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        pmrem.compileEquirectangularShader();
        this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environment = this.envTex;
        pmrem.dispose();
      } catch (e2) {
        console.warn('RoomEnvironment fallback:', e2);
      }
    }

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.requestRender();
    });

    // Procedural marble texture
    this.marbleTexture = createMarbleTexture();

    // Initialize ALL state & container fields before invoking any setup methods
    this.layerGroups = new Map(); // layerId -> THREE.Group
    this.reflectionGroups = new Map(); // layerId -> THREE.Group
    this.selectionRing = null;
    this.selectedLayerId = null;
    this.stickerImages = new Map(); // layerId -> HTMLImageElement

    this.lightAzimuth = 0.65;
    this.lightElevation = 1.05;
    this.lightIntensity = 2.35;

    this.bgState = {
      type: 'gradient_silver',
      solidColor: '#efe7d8',
      topColor: '#fafafa',
      bottomColor: '#868890',
      imageDataUrl: null,
      imageBlur: 0,
      reflectionOpacity: 0.14,
      shadowOpacity: 0.56,
      shadowRadius: 4.5,
      shadowColor: '#0c0d10',
      bloomOpacity: 0.0,
      bloomColor: '#e0a81c'
    };

    this.orbit = {
      theta: 0.42,
      phi: 0.82,
      radius: 9.2,
      target: new THREE.Vector3(0, 0.0, 0.0),
      fov: 35
    };

    this.interactionMode = 'orbit'; // 'orbit' | 'move' | 'eyedropper'
    this.pointers = new Map();
    this.lastPinchDist = 0;
    this.lastMid = null;
    this.downPos = null;
    this.downTime = 0;
    this.isDragging = false;
    this.lastTapTime = 0;
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.needsRender = true;
    this.isExporting = false;
    this.rafId = null;

    // Now safely invoke setup routines
    this.setupLights();
    this.setupStudioFloor();
    this.updateCamera();
    this.bindEvents();
    this.resize();
    this.startLoop();
  }

  setupLights() {
    this.hemiLight = new THREE.HemisphereLight('#fffdf8', '#c8bba8', 0.88);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fffbf2', this.lightIntensity);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 30;
    const d = 7.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.keyLight.shadow.radius = 6.5; // ultra-soft studio shadow blur
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#e8eef8', 0.85);
    this.fillLight.position.set(-6, 5, 4);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#fff3dc', 0.92);
    this.rimLight.position.set(-2, 7, -8);
    this.scene.add(this.rimLight);

    this.updateLights();
  }

  updateLights() {
    const r = 12;
    const x = Math.sin(this.lightAzimuth) * Math.cos(this.lightElevation) * r;
    const y = Math.max(3.5, Math.sin(this.lightElevation) * r);
    const z = Math.cos(this.lightAzimuth) * Math.cos(this.lightElevation) * r;
    this.keyLight.position.set(x, y, z);
    this.keyLight.intensity = this.lightIntensity;
    this.fillLight.intensity = this.lightIntensity * 0.36;
    this.rimLight.intensity = this.lightIntensity * 0.42;
    this.requestRender();
  }

  setLight(azimuthDeg, elevationDeg, intensity) {
    if (azimuthDeg !== undefined) this.lightAzimuth = (azimuthDeg * Math.PI) / 180;
    if (elevationDeg !== undefined) this.lightElevation = (elevationDeg * Math.PI) / 180;
    if (intensity !== undefined) this.lightIntensity = intensity;
    this.updateLights();
  }

  setupStudioFloor() {
    // Primary soft shadow catcher plane at Y = 0
    const shadowGeo = new THREE.PlaneGeometry(42, 42);
    this.shadowMat = new THREE.ShadowMaterial({
      opacity: this.bgState.shadowOpacity,
      color: '#1b1611'
    });
    this.shadowFloor = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.shadowFloor.rotation.x = -Math.PI * 0.5;
    this.shadowFloor.position.y = 0.0;
    this.shadowFloor.receiveShadow = true;
    this.scene.add(this.shadowFloor);

    // Subtle secondary ambient floor bounce tint (invisible when transparent)
    const bounceGeo = new THREE.PlaneGeometry(42, 42);
    this.bounceMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    this.bounceFloor = new THREE.Mesh(bounceGeo, this.bounceMat);
    this.bounceFloor.rotation.x = -Math.PI * 0.5;
    this.bounceFloor.position.y = -0.002;
    this.scene.add(this.bounceFloor);

    // Lightweight warm additive glow/bloom halo beneath luxury gold letters
    this.bloomTex = createRadialGlowTexture('#ffca45');
    this.bloomMat = new THREE.MeshBasicMaterial({
      map: this.bloomTex,
      color: new THREE.Color('#e0a81c'),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.bloomPlane = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), this.bloomMat);
    this.bloomPlane.rotation.x = -Math.PI * 0.5;
    this.bloomPlane.position.y = 0.012;
    this.scene.add(this.bloomPlane);

    this.applyBackgroundUI();
  }

  setBackground(bgUpdate) {
    this.bgState = { ...this.bgState, ...bgUpdate };
    this.applyBackgroundUI();
    this.requestRender();
  }

  applyBackgroundUI() {
    const checker = document.getElementById('checker-bg');
    const bgImgEl = document.getElementById('bg-image-layer');
    const body = document.body;

    const {
      type, solidColor, topColor, bottomColor,
      imageDataUrl, imageBlur, shadowOpacity, shadowRadius, shadowColor,
      reflectionOpacity, bloomOpacity, bloomColor
    } = this.bgState;

    this.shadowMat.opacity = shadowOpacity ?? 0.42;
    if (shadowColor) this.shadowMat.color.set(shadowColor);
    if (shadowRadius !== undefined && this.keyLight) {
      this.keyLight.shadow.radius = shadowRadius;
    }

    if (this.bloomMat && this.bloomPlane) {
      const bOp = type === 'transparent' ? 0 : (bloomOpacity ?? 0);
      this.bloomMat.opacity = bOp;
      if (bloomColor) this.bloomMat.color.set(bloomColor);
      this.bloomPlane.visible = bOp > 0.01;
    }

    if (type === 'transparent') {
      this.scene.background = null;
      this.renderer.setClearColor(0x000000, 0);
      if (checker) checker.style.display = 'block';
      if (bgImgEl) bgImgEl.style.display = 'none';
      body.style.background = 'transparent';
    } else if (type === 'image' && imageDataUrl) {
      this.scene.background = null;
      this.renderer.setClearColor(0x000000, 0);
      if (checker) checker.style.display = 'none';
      if (bgImgEl) {
        bgImgEl.style.display = 'block';
        bgImgEl.style.backgroundImage = `url("${imageDataUrl}")`;
        bgImgEl.style.filter = `blur(${imageBlur || 0}px)`;
      }
      body.style.background = '#111';
    } else {
      if (checker) checker.style.display = 'none';
      if (bgImgEl) bgImgEl.style.display = 'none';
      let top = topColor || '#fffefb';
      let bot = bottomColor || '#d9cbb2';
      if (type === 'gradient_cream') { top = topColor || '#fffefb'; bot = bottomColor || '#d9cbb2'; }
      else if (type === 'gradient_silver') { top = topColor || '#fafafa'; bot = bottomColor || '#868890'; }
      else if (type === 'gradient_dark') { top = topColor || '#26272c'; bot = bottomColor || '#060608'; }
      else if (type === 'solid') { top = solidColor || '#efe7d8'; bot = solidColor || '#efe7d8'; }

      this.scene.background = createStudioGradientTexture(top, bot, type);
      this.renderer.setClearColor(new THREE.Color(bot), 1);
      body.style.background = bot;
    }

    // Update reflection opacity on all existing reflection groups
    const reflOp = reflectionOpacity ?? 0.16;
    for (const grp of this.reflectionGroups.values()) {
      grp.visible = reflOp > 0.01 && type !== 'transparent';
      grp.traverse((child) => {
        if (child.isMesh && child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach(m => { m.opacity = reflOp * 0.65; });
        }
      });
    }
  }

  // Automatically frame the active 3D layers so text fills ~70% of the viewport width!
  fitCameraToWidth(fillRatio = 0.70) {
    const unionBox = new THREE.Box3();
    for (const grp of this.layerGroups.values()) {
      grp.updateMatrixWorld(true);
      unionBox.expandByObject(grp);
    }
    if (unionBox.isEmpty()) return;

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    unionBox.getCenter(center);
    unionBox.getSize(size);
    this.orbit.target.copy(center);

    // Update bloom glow position/scale under the active composition
    if (this.bloomPlane) {
      this.bloomPlane.position.set(center.x, 0.012, center.z);
      this.bloomPlane.scale.set(Math.max(1.2, size.x * 0.16), Math.max(1.2, size.z * 0.28), 1);
    }

    // Place camera at unit direction for current theta/phi, then solve exact distance for 70% projected width
    const { theta, phi, fov } = this.orbit;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.sin(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.cos(theta)
    ).normalize();

    const corners = [
      new THREE.Vector3(unionBox.min.x, unionBox.min.y, unionBox.min.z),
      new THREE.Vector3(unionBox.min.x, unionBox.min.y, unionBox.max.z),
      new THREE.Vector3(unionBox.min.x, unionBox.max.y, unionBox.min.z),
      new THREE.Vector3(unionBox.min.x, unionBox.max.y, unionBox.max.z),
      new THREE.Vector3(unionBox.max.x, unionBox.min.y, unionBox.min.z),
      new THREE.Vector3(unionBox.max.x, unionBox.min.y, unionBox.max.z),
      new THREE.Vector3(unionBox.max.x, unionBox.max.y, unionBox.min.z),
      new THREE.Vector3(unionBox.max.x, unionBox.max.y, unionBox.max.z)
    ];

    const aspect = this.camera.aspect || 0.7;
    const vHalf = Math.tan(THREE.MathUtils.degToRad(fov) * 0.5);
    const hHalf = vHalf * aspect;

    // Binary search exact camera distance so max |ndc.x| ≈ fillRatio (and |ndc.y| <= 0.76)
    let lo = 2.0, hi = 28.0;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) * 0.5;
      this.camera.position.copy(center).addScaledVector(dir, mid);
      this.camera.lookAt(center);
      this.camera.updateMatrixWorld(true);
      this.camera.updateProjectionMatrix();
      let maxAbsX = 0, maxAbsY = 0;
      for (const c of corners) {
        const p = c.clone().project(this.camera);
        maxAbsX = Math.max(maxAbsX, Math.abs(p.x));
        maxAbsY = Math.max(maxAbsY, Math.abs(p.y));
      }
      if (maxAbsX > fillRatio || maxAbsY > 0.72) lo = mid;
      else hi = mid;
    }
    this.orbit.radius = Math.max(3.2, Math.min(20, hi));
    this.updateCamera();
  }

  setCameraPreset(presetId) {
    const p = CAMERA_PRESETS[presetId];
    if (!p) return;
    this.orbit.theta = p.theta;
    this.orbit.phi = p.phi;
    this.orbit.radius = p.radius;
    this.orbit.fov = p.fov;
    this.orbit.target.set(0, p.targetY, 0);
    this.updateCamera();
  }

  setCameraParams({ tiltDeg, yawDeg, fov, zoom }) {
    if (tiltDeg !== undefined) this.orbit.phi = Math.max(0.18, Math.min(1.52, (tiltDeg * Math.PI) / 180));
    if (yawDeg !== undefined) this.orbit.theta = (yawDeg * Math.PI) / 180;
    if (fov !== undefined) this.orbit.fov = Math.max(18, Math.min(62, fov));
    if (zoom !== undefined) this.orbit.radius = Math.max(3.6, Math.min(18, zoom));
    this.updateCamera();
  }

  updateCamera() {
    const { theta, phi, radius, target, fov } = this.orbit;
    const x = target.x + radius * Math.sin(phi) * Math.sin(theta);
    const y = target.y + radius * Math.cos(phi);
    const z = target.z + radius * Math.sin(phi) * Math.cos(theta);
    this.camera.fov = fov;
    this.camera.position.set(x, Math.max(0.25, y), z);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  setInteractionMode(mode) {
    this.interactionMode = mode;
    const ring = document.getElementById('eyedropper-ring');
    if (ring) ring.style.display = 'none';
  }

  syncLayers(layers, selectedId) {
    this.selectedLayerId = selectedId;
    const incomingIds = new Set(layers.map(l => l.id));

    // Remove deleted layers
    for (const [id, grp] of this.layerGroups.entries()) {
      if (!incomingIds.has(id)) {
        this.disposeGroup(grp);
        this.scene.remove(grp);
        this.layerGroups.delete(id);
        this.stickerImages.delete(id);
      }
    }
    for (const [id, grp] of this.reflectionGroups.entries()) {
      if (!incomingIds.has(id)) {
        this.disposeGroup(grp, false);
        this.scene.remove(grp);
        this.reflectionGroups.delete(id);
      }
    }

    // Build/update each layer
    for (const layer of layers) {
      this.rebuildLayer(layer);
    }

    this.applyBackgroundUI();
    this.requestRender();
  }

  rebuildLayer(layer) {
    // Dispose old geometry for this layer
    if (this.layerGroups.has(layer.id)) {
      const old = this.layerGroups.get(layer.id);
      this.disposeGroup(old);
      this.scene.remove(old);
      this.layerGroups.delete(layer.id);
    }
    if (this.reflectionGroups.has(layer.id)) {
      const oldR = this.reflectionGroups.get(layer.id);
      this.disposeGroup(oldR, false);
      this.scene.remove(oldR);
      this.reflectionGroups.delete(layer.id);
    }

    if (layer.visible === false) return;

    const group = new THREE.Group();
    group.userData.layerId = layer.id;

    // Materials
    const frontTransparent = (layer.frontAlpha ?? 1) < 0.99;
    const sideTransparent = (layer.sideAlpha ?? 1) < 0.99;

    const frontMat = new THREE.MeshPhysicalMaterial({
      color: layer.marble ? '#ffffff' : new THREE.Color(layer.frontColor || '#07080a'),
      map: layer.marble ? this.marbleTexture : null,
      metalness: layer.frontMetalness ?? 0.20,
      roughness: layer.frontRoughness ?? 0.12,
      clearcoat: layer.clearcoat ?? 1.0,
      clearcoatRoughness: layer.clearcoatRoughness ?? 0.04,
      envMapIntensity: layer.frontRoughness > 0.4 ? 0.65 : 1.75,
      transparent: frontTransparent,
      opacity: layer.frontAlpha ?? 1
    });

    const sideEnvIntensity = layer.envMapIntensity ?? 2.6;
    const sideMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(layer.sideColor || '#eaedf2'),
      metalness: layer.metalness ?? 1.0,
      roughness: layer.roughness ?? 0.20,
      clearcoat: layer.metalness >= 0.9 ? 0.35 : 0.6,
      clearcoatRoughness: 0.12,
      envMapIntensity: sideEnvIntensity,
      transparent: sideTransparent,
      opacity: layer.sideAlpha ?? 1
    });

    const heartMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(layer.heartColor || '#f0232b'),
      metalness: 0.12,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.65
    });

    const depth = Math.max(0.05, Math.min(2.4, layer.depth ?? 0.68));
    const bevelSize = Math.max(0.0, Math.min(0.12, layer.bevelSize ?? 0.042));
    const bevelThickness = Math.max(0.0, Math.min(0.14, layer.bevelThickness ?? 0.048));
    const bevelSegments = Math.max(1, Math.min(8, Math.round(layer.bevelSegments ?? 4)));

    if (layer.type === 'sticker' && layer.imageDataUrl) {
      let img = this.stickerImages.get(layer.id);
      if (!img) {
        img = new Image();
        img.onload = () => {
          this.stickerImages.set(layer.id, img);
          this.rebuildLayer(layer);
          this.requestRender();
        };
        img.src = layer.imageDataUrl;
        return;
      }
      const { mesh } = buildSticker3DMesh(img, sideMat, {
        depth,
        bevelSize,
        bevelThickness,
        targetHeight: layer.fontSize || 2.1
      });
      mesh.userData.layerId = layer.id;
      group.add(mesh);
    } else {
      // Real HarfBuzz + opentype.js 3D extrusion
      const layout = this.shaper.buildLayout(
        layer.text || '',
        layer.fontId || 'vazirmatn',
        layer.fontSize || 2.0,
        layer.lineSpacing || 1.22,
        layer.align || 'center'
      );

      const extrudeSettings = {
        depth,
        bevelEnabled: bevelSize > 0.001 || bevelThickness > 0.001,
        bevelThickness,
        bevelSize,
        bevelSegments,
        curveSegments: 12
      };

      const outlineMat = layer.outlineEnabled
        ? new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(layer.outlineColor || '#f5c74b'),
            metalness: layer.outlineMetalness ?? 1.0,
            roughness: layer.outlineRoughness ?? 0.16,
            clearcoat: 0.75,
            clearcoatRoughness: 0.10,
            envMapIntensity: Math.max(2.6, sideEnvIntensity)
          })
        : null;

      const addExtrudedShapes = (shapes, x, y, topMaterial) => {
        const geo = new THREE.ExtrudeGeometry(shapes, extrudeSettings);
        // Back rests on Z = -depth, front face at Z = 0
        geo.translate(x, y, -depth);
        const mesh = new THREE.Mesh(geo, [topMaterial, sideMat]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.layerId = layer.id;
        group.add(mesh);

        if (outlineMat && (layer.outlineSize ?? 0.03) > 0.004) {
          const outShapes = offsetShapes(shapes, layer.outlineSize);
          const outGeo = new THREE.ExtrudeGeometry(outShapes, {
            depth: depth * 0.992,
            bevelEnabled: true,
            bevelThickness: bevelThickness * 1.18,
            bevelSize: bevelSize * 1.12,
            bevelSegments: 4,
            curveSegments: 10
          });
          // Slight proud Z offset creates a razor-crisp metallic rim catching light around matte charcoal top face
          outGeo.translate(x, y, -depth * 1.004);
          const outMesh = new THREE.Mesh(outGeo, outlineMat);
          outMesh.castShadow = true;
          outMesh.receiveShadow = true;
          outMesh.userData.layerId = layer.id;
          group.add(outMesh);
        }
      };

      for (const g of layout.glyphs) {
        addExtrudedShapes(g.shapes, g.x, g.y, frontMat);
      }
      for (const h of layout.hearts) {
        addExtrudedShapes(h.shapes, h.x, h.y, heartMat);
      }
    }

    // Transform & sit flush on floor Y = 0
    group.rotation.set(layer.rotX ?? -Math.PI * 0.5, layer.rotY ?? 0, layer.rotZ ?? 0);
    const sc = layer.scale ?? 1;
    group.scale.set(sc, sc, sc);
    group.position.set(layer.posX ?? 0, 0, layer.posZ ?? 0);
    group.updateMatrixWorld(true);

    // Measure lowest Y so bottom of extruded wall touches studio floor seamlessly!
    const box = new THREE.Box3().setFromObject(group);
    if (isFinite(box.min.y)) {
      const liftY = (layer.posY ?? 0) + 0.003;
      group.position.y += -box.min.y + liftY;
    }

    this.scene.add(group);
    this.layerGroups.set(layer.id, group);

    // Lightweight mirror ghost reflection beneath the layer (runs silky smooth on Galaxy S20 FE)
    const reflGroup = group.clone(true);
    reflGroup.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
        const baseColor = child.material && !Array.isArray(child.material)
          ? child.material.color
          : (Array.isArray(child.material) && child.material[1] ? child.material[1].color : new THREE.Color('#cfc6b4'));
        child.material = new THREE.MeshBasicMaterial({
          color: baseColor,
          transparent: true,
          opacity: (this.bgState.reflectionOpacity ?? 0.16) * 0.55,
          depthWrite: false
        });
      }
    });
    reflGroup.scale.y = -Math.abs(reflGroup.scale.y) * 0.28;
    reflGroup.updateMatrixWorld(true);
    const rBox = new THREE.Box3().setFromObject(reflGroup);
    if (isFinite(rBox.max.y)) {
      reflGroup.position.y += -rBox.max.y - 0.004;
    }
    this.scene.add(reflGroup);
    this.reflectionGroups.set(layer.id, reflGroup);
  }

  disposeGroup(group, disposeGeometries = true) {
    const mats = new Set();
    group.traverse((child) => {
      if (child.isMesh) {
        if (disposeGeometries && child.geometry) child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach(m => mats.add(m));
        else if (child.material) mats.add(child.material);
      }
    });
    for (const m of mats) {
      if (m.map && m.map !== this.marbleTexture) m.map.dispose();
      m.dispose();
    }
  }

  // Export crisp 3000px PNG/JPG in any aspect ratio!
  async exportImage(options = {}) {
    const width = Math.min(4096, Math.max(512, Math.round(options.width || 3000)));
    const height = Math.min(4096, Math.max(512, Math.round(options.height || 3000)));
    const format = options.format === 'jpg' ? 'image/jpeg' : 'image/png';
    const transparent = Boolean(options.transparent) && format === 'image/png';

    this.isExporting = true;
    const prevW = this.canvas.clientWidth || 1;
    const prevH = this.canvas.clientHeight || 1;
    const prevPR = this.renderer.getPixelRatio();
    const prevBg = this.scene.background;
    const prevClearAlpha = this.renderer.getClearAlpha();

    try {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(width, height, false);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();

      if (transparent) {
        this.scene.background = null;
        this.renderer.setClearColor(0x000000, 0);
        for (const r of this.reflectionGroups.values()) r.visible = false;
        if (this.bloomPlane) this.bloomPlane.visible = false;
      }

      this.renderer.render(this.scene, this.camera);

      // Composite onto 2D canvas if user has a gallery background image (so blur & photo export too!)
      if (!transparent && this.bgState.type === 'image' && this.bgState.imageDataUrl) {
        const outCanvas = document.createElement('canvas');
        outCanvas.width = width;
        outCanvas.height = height;
        const ctx = outCanvas.getContext('2d');
        const bgImg = await loadImage(this.bgState.imageDataUrl);
        if ((this.bgState.imageBlur || 0) > 0) {
          ctx.filter = `blur(${(this.bgState.imageBlur || 0) * (width / 720)}px)`;
        }
        drawCoverImage(ctx, bgImg, width, height);
        ctx.filter = 'none';
        ctx.drawImage(this.canvas, 0, 0, width, height);
        return outCanvas.toDataURL(format, 0.94);
      }

      return this.canvas.toDataURL(format, 0.94);
    } finally {
      this.renderer.setPixelRatio(prevPR);
      this.renderer.setSize(prevW, prevH, false);
      this.camera.aspect = prevW / prevH;
      this.camera.updateProjectionMatrix();
      this.scene.background = prevBg;
      this.renderer.setClearColor(this.renderer.getClearColor(new THREE.Color()), prevClearAlpha);
      this.applyBackgroundUI();
      this.isExporting = false;
      this.requestRender();
    }
  }

  sampleColorAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height - 1, clientY - rect.top));
    const gl = this.renderer.getContext();
    const dpr = this.renderer.getPixelRatio();
    const px = Math.floor(x * dpr);
    const py = Math.floor((rect.height - y) * dpr);
    const pixel = new Uint8Array(4);
    this.renderer.render(this.scene, this.camera);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    const toHex = (n) => n.toString(16).padStart(2, '0');
    return `#${toHex(pixel[0])}${toHex(pixel[1])}${toHex(pixel[2])}`;
  }

  pickLayerAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const groups = Array.from(this.layerGroups.values());
    const hits = this.raycaster.intersectObjects(groups, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && !obj.userData.layerId && obj.parent) obj = obj.parent;
      return obj?.userData?.layerId || null;
    }
    return null;
  }

  projectToGround(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const pt = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(this.groundPlane, pt);
    return pt;
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    }

    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.interactionMode === 'eyedropper') {
        const hex = this.sampleColorAt(e.clientX, e.clientY);
        const ring = document.getElementById('eyedropper-ring');
        if (ring) {
          ring.style.display = 'block';
          ring.style.left = `${e.clientX}px`;
          ring.style.top = `${e.clientY}px`;
          ring.style.background = hex;
        }
        return;
      }

      if (this.pointers.size === 1) {
        this.downPos = { x: e.clientX, y: e.clientY };
        this.downTime = performance.now();
        this.isDragging = false;
      } else if (this.pointers.size === 2) {
        const pts = Array.from(this.pointers.values());
        this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.lastMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const prev = this.pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.interactionMode === 'eyedropper') {
        const hex = this.sampleColorAt(e.clientX, e.clientY);
        const ring = document.getElementById('eyedropper-ring');
        if (ring) {
          ring.style.display = 'block';
          ring.style.left = `${e.clientX}px`;
          ring.style.top = `${e.clientY}px`;
          ring.style.background = hex;
        }
        return;
      }

      if (this.pointers.size === 1) {
        if (this.downPos && Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y) > 5) {
          this.isDragging = true;
        }
        if (this.interactionMode === 'move' && this.selectedLayerId && this.layerGroups.has(this.selectedLayerId)) {
          const p0 = this.projectToGround(prev.x, prev.y);
          const p1 = this.projectToGround(e.clientX, e.clientY);
          const grp = this.layerGroups.get(this.selectedLayerId);
          const refl = this.reflectionGroups.get(this.selectedLayerId);
          const mvx = p1.x - p0.x;
          const mvz = p1.z - p0.z;
          grp.position.x += mvx;
          grp.position.z += mvz;
          if (refl) { refl.position.x += mvx; refl.position.z += mvz; }
          this.requestRender();
        } else {
          // Smooth 3D orbit rotation
          this.orbit.theta -= dx * 0.0085;
          this.orbit.phi = Math.max(0.18, Math.min(1.52, this.orbit.phi - dy * 0.0072));
          this.updateCamera();
        }
      } else if (this.pointers.size === 2) {
        const pts = Array.from(this.pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        if (this.lastPinchDist > 10) {
          const ratio = this.lastPinchDist / Math.max(10, dist);
          if (this.interactionMode === 'move' && this.selectedLayerId && this.callbacks.onLayerTransform) {
            const scaleFactor = dist / Math.max(10, this.lastPinchDist);
            this.callbacks.onLayerTransform(this.selectedLayerId, { scaleDelta: scaleFactor });
          } else {
            this.orbit.radius = Math.max(3.5, Math.min(18, this.orbit.radius * ratio));
            this.updateCamera();
          }
        }
        if (this.lastMid) {
          const mdx = mid.x - this.lastMid.x;
          const mdy = mid.y - this.lastMid.y;
          const panScale = this.orbit.radius * 0.0014;
          const right = new THREE.Vector3(Math.cos(this.orbit.theta), 0, -Math.sin(this.orbit.theta));
          const fwd = new THREE.Vector3(-Math.sin(this.orbit.theta), 0, -Math.cos(this.orbit.theta));
          this.orbit.target.addScaledVector(right, -mdx * panScale);
          this.orbit.target.addScaledVector(fwd, mdy * panScale);
          this.updateCamera();
        }
        this.lastPinchDist = dist;
        this.lastMid = mid;
      }
    });

    const onUp = (e) => {
      if (this.interactionMode === 'eyedropper') {
        const hex = this.sampleColorAt(e.clientX, e.clientY);
        const ring = document.getElementById('eyedropper-ring');
        if (ring) ring.style.display = 'none';
        this.interactionMode = 'orbit';
        if (this.callbacks.onEyedropperPick) this.callbacks.onEyedropperPick(hex);
        this.pointers.delete(e.pointerId);
        return;
      }

      if (this.interactionMode === 'move' && this.isDragging && this.selectedLayerId && this.layerGroups.has(this.selectedLayerId)) {
        const grp = this.layerGroups.get(this.selectedLayerId);
        if (this.callbacks.onLayerMoveEnd) {
          this.callbacks.onLayerMoveEnd(this.selectedLayerId, grp.position.x, grp.position.z);
        }
      }

      if (!this.isDragging && this.pointers.size === 1) {
        const now = performance.now();
        const picked = this.pickLayerAt(e.clientX, e.clientY);
        if (picked && this.callbacks.onSelectLayer) {
          this.callbacks.onSelectLayer(picked);
        }
        if (now - this.lastTapTime < 280) {
          this.setCameraPreset('perspective');
        }
        this.lastTapTime = now;
      }

      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) {
        this.lastPinchDist = 0;
        this.lastMid = null;
      }
    };

    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.requestRender();
  }

  requestRender() {
    this.needsRender = true;
  }

  startLoop() {
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      if (this.needsRender && !this.isExporting) {
        this.needsRender = false;
        this.renderer.render(this.scene, this.camera);
      }
    };
    tick();
  }
}

// High-contrast photographer's studio softbox environment scene
// Alternating pure-white softboxes & deep black negative-fill flags produce crisp chrome & 24K gold reflections!
function createHighContrastStudioEnv() {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#090a0d');

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const addPanel = (colorHex, intensity, pos, rot, scale) => {
    const c = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const m = new THREE.Mesh(panelGeo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.scale.set(scale[0], scale[1], 1);
    s.add(m);
  };

  // Overhead crisp softbox strip (primary bright sheen across top bevels)
  addPanel('#ffffff', 12.0, [0, 12, 0], [Math.PI * 0.5, 0, 0], [18, 6]);
  // Bright front-left vertical strip (signature chrome bright edge on فوتوجی)
  addPanel('#f6f8ff', 14.0, [-10, 4, 6], [0, Math.PI * 0.34, 0], [4.5, 16]);
  // Warm right strip (gives 24K gold & cream pearl rich warm-to-cool transition)
  addPanel('#fff1cf', 11.5, [11, 5, 4], [0, -Math.PI * 0.42, 0], [5.5, 14]);
  // Sharp rear rim light panel
  addPanel('#ffffff', 9.0, [2, 6, -12], [0, 0, 0], [20, 5]);
  // Secondary narrow highlight strip
  addPanel('#ffffff', 15.0, [-4, 9, -8], [Math.PI * 0.25, 0.3, 0], [14, 2.2]);

  // Deep black negative-fill flags right beside softboxes for dramatic chrome contrast
  addPanel('#010102', 1.0, [-11, 2, -2], [0, Math.PI * 0.5, 0], [6, 18]);
  addPanel('#020203', 1.0, [10, 1, -4], [0, -Math.PI * 0.5, 0], [7, 18]);
  addPanel('#030304', 1.0, [0, -8, 0], [-Math.PI * 0.5, 0, 0], [28, 28]);

  return s;
}

function createRadialGlowTexture(hexColor) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(hexColor);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  grad.addColorStop(0.0, `rgba(${r},${g},${b},0.85)`);
  grad.addColorStop(0.38, `rgba(${r},${g},${b},0.35)`);
  grad.addColorStop(0.75, `rgba(${r},${g},${b},0.08)`);
  grad.addColorStop(1.0, `rgba(${r},${g},${b},0.0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStudioGradientTexture(topHex, botHex, bgType = 'gradient_cream') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  if (bgType === 'gradient_silver') {
    // Crisp white top-left to cool studio grey bottom-right (matches فوتوجی)
    const grad = ctx.createLinearGradient(0, 0, 420, 512);
    grad.addColorStop(0.0, topHex);
    grad.addColorStop(0.45, blendHex(topHex, botHex, 0.35));
    grad.addColorStop(1.0, botHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    const spot = ctx.createRadialGradient(180, 120, 10, 200, 160, 320);
    spot.addColorStop(0, 'rgba(255,255,255,0.45)');
    spot.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, 512, 512);
  } else if (bgType === 'gradient_dark') {
    // Glossy obsidian studio with soft spotlight glow under the gold letters
    const grad = ctx.createRadialGradient(256, 265, 20, 256, 256, 380);
    grad.addColorStop(0.0, topHex);
    grad.addColorStop(0.55, blendHex(topHex, botHex, 0.62));
    grad.addColorStop(1.0, botHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  } else {
    // Warm sunlit cream studio gradient with light from top-right (matches I ♥ 3D)
    const grad = ctx.createRadialGradient(340, 140, 20, 240, 280, 460);
    grad.addColorStop(0.0, topHex);
    grad.addColorStop(0.55, blendHex(topHex, botHex, 0.48));
    grad.addColorStop(1.0, botHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    const vig = ctx.createLinearGradient(0, 0, 0, 512);
    vig.addColorStop(0, 'rgba(255,255,255,0.28)');
    vig.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    vig.addColorStop(1, 'rgba(130,108,76,0.14)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 512, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMarbleTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f6f2';
  ctx.fillRect(0, 0, 512, 512);

  // Delicate Carrara marble veins
  ctx.strokeStyle = 'rgba(160, 152, 138, 0.24)';
  for (let i = 0; i < 18; i++) {
    ctx.lineWidth = 1 + (i % 4) * 1.4;
    ctx.beginPath();
    let x = Math.random() * 512;
    let y = 0;
    ctx.moveTo(x, y);
    while (y < 520) {
      x += (Math.random() - 0.45) * 44;
      y += 28 + Math.random() * 26;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(212, 178, 108, 0.22)';
  for (let i = 0; i < 6; i++) {
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    let x = Math.random() * 512;
    let y = 0;
    ctx.moveTo(x, y);
    while (y < 520) {
      x += (Math.random() - 0.5) * 52;
      y += 32 + Math.random() * 28;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function blendHex(a, b, t) {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  ca.lerp(cb, t);
  return `#${ca.getHexString()}`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCoverImage(ctx, img, w, h) {
  const ir = img.width / img.height;
  const cr = w / h;
  let dw, dh, dx, dy;
  if (ir > cr) {
    dh = h; dw = h * ir; dx = (w - dw) * 0.5; dy = 0;
  } else {
    dw = w; dh = w / ir; dx = 0; dy = (h - dh) * 0.5;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}
