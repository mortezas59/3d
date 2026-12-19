// Ready-made style presets & sample showcase scenes calibrated precisely to the 3 reference renders

export const STYLE_PRESETS = {
  black_chrome: {
    id: 'black_chrome',
    name: 'مشکی کروم',
    // Glossy obsidian top face
    frontColor: '#050507',
    frontAlpha: 1,
    frontMetalness: 0.25,
    frontRoughness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    // Gleaming high-contrast liquid chrome silver side walls
    sideColor: '#eaedf2',
    sideAlpha: 1,
    metalness: 1.0,
    roughness: 0.20,
    envMapIntensity: 3.1,
    heartColor: '#e5252b',
    // Deep ~35% extrusion with rounded 4% bevel & 4 segments
    depth: 0.72,
    bevelSize: 0.046,
    bevelThickness: 0.056,
    bevelSegments: 4,
    outlineEnabled: false,
    outlineColor: '#dfe3ea',
    outlineSize: 0.025,
    outlineMetalness: 1.0,
    outlineRoughness: 0.15,
    marble: false,
    // Background: crisp white top-left to cool studio grey bottom-right
    bgType: 'gradient_silver',
    bgColor: '#cfd1d6',
    bgTop: '#fafafa',
    bgBottom: '#868890',
    reflectionOpacity: 0.12,
    shadowOpacity: 0.62,
    shadowRadius: 3.6,
    shadowColor: '#0c0d10',
    bloomOpacity: 0.0,
    bloomColor: '#ffffff',
    // Camera: low bottom-left ~35 deg, wide FOV 45
    cameraPreset: 'chrome_low_left',
    light: { azimuth: -40, elevation: 52, intensity: 2.65 }
  },
  luxury_gold: {
    id: 'luxury_gold',
    name: 'قاب طلایی',
    // Deep matte charcoal top face
    frontColor: '#1c1d20',
    frontAlpha: 1,
    frontMetalness: 0.10,
    frontRoughness: 0.65,
    clearcoat: 0.14,
    clearcoatRoughness: 0.55,
    // Gleaming metallic 24K gold side walls (#d4a017)
    sideColor: '#d4a017',
    sideAlpha: 1,
    metalness: 1.0,
    roughness: 0.25,
    envMapIntensity: 3.0,
    heartColor: '#d4a017',
    // Architectural gold frame & crisp thin glowing rim around every letter
    depth: 0.62,
    bevelSize: 0.026,
    bevelThickness: 0.032,
    bevelSegments: 4,
    outlineEnabled: true,
    outlineColor: '#f5c74b',
    outlineSize: 0.034,
    outlineMetalness: 1.0,
    outlineRoughness: 0.16,
    marble: false,
    // Glossy dark obsidian floor with crisp reflections & warm bloom glow
    bgType: 'gradient_dark',
    bgColor: '#111214',
    bgTop: '#26272c',
    bgBottom: '#060608',
    reflectionOpacity: 0.48,
    shadowOpacity: 0.72,
    shadowRadius: 5.5,
    shadowColor: '#000000',
    bloomOpacity: 0.42,
    bloomColor: '#e0a81c',
    // Camera: top-left ~45 deg
    cameraPreset: 'gold_top_left',
    light: { azimuth: -48, elevation: 62, intensity: 2.75 }
  },
  black_cream: {
    id: 'black_cream',
    name: 'مشکی و کرم',
    // Ultra-glossy obsidian black top face
    frontColor: '#07080a',
    frontAlpha: 1,
    frontMetalness: 0.20,
    frontRoughness: 0.10,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    // Thick warm cream/pearl ivory side walls with smooth light-to-dark shading
    sideColor: '#f0e8d7',
    sideAlpha: 1,
    metalness: 0.62,
    roughness: 0.22,
    envMapIntensity: 2.05,
    heartColor: '#f0232b',
    depth: 0.68,
    bevelSize: 0.032,
    bevelThickness: 0.038,
    bevelSegments: 4,
    outlineEnabled: false,
    outlineColor: '#efe7d6',
    outlineSize: 0.028,
    outlineMetalness: 0.65,
    outlineRoughness: 0.22,
    marble: false,
    // Warm sunlit cream studio gradient with soft diffused shadow from top-right light
    bgType: 'gradient_cream',
    bgColor: '#efe7d8',
    bgTop: '#fffefb',
    bgBottom: '#d9cbb2',
    reflectionOpacity: 0.14,
    shadowOpacity: 0.36,
    shadowRadius: 8.8,
    shadowColor: '#4c3e2c',
    bloomOpacity: 0.0,
    bloomColor: '#fff3d6',
    // Camera: balanced hero perspective
    cameraPreset: 'cream_perspective',
    light: { azimuth: 52, elevation: 58, intensity: 2.55 }
  },
  white_marble_gold: {
    id: 'white_marble_gold',
    name: 'مرمر طلایی',
    frontColor: '#f6f3ed',
    frontAlpha: 1,
    frontMetalness: 0.08,
    frontRoughness: 0.14,
    clearcoat: 0.96,
    clearcoatRoughness: 0.06,
    sideColor: '#e2b64c',
    sideAlpha: 1,
    metalness: 0.96,
    roughness: 0.22,
    envMapIntensity: 2.4,
    heartColor: '#d43a3a',
    depth: 0.62,
    bevelSize: 0.030,
    bevelThickness: 0.034,
    bevelSegments: 4,
    outlineEnabled: false,
    outlineColor: '#e2b64c',
    outlineSize: 0.030,
    outlineMetalness: 0.95,
    outlineRoughness: 0.20,
    marble: true,
    bgType: 'gradient_cream',
    bgColor: '#f1ece2',
    bgTop: '#ffffff',
    bgBottom: '#ddd2be',
    reflectionOpacity: 0.18,
    shadowOpacity: 0.38,
    shadowRadius: 7.5,
    shadowColor: '#4c4132',
    bloomOpacity: 0.10,
    bloomColor: '#f2c95e',
    cameraPreset: 'cream_perspective',
    light: { azimuth: 45, elevation: 60, intensity: 2.45 }
  }
};

export const CAMERA_PRESETS = {
  chrome_low_left: { name: 'کروم پایین‌چپ', theta: -0.60, phi: 0.98, radius: 7.4, fov: 45, targetY: 0.08 },
  gold_top_left: { name: 'طلایی بالا‌چپ', theta: -0.76, phi: 0.78, radius: 7.8, fov: 38, targetY: 0.05 },
  cream_perspective: { name: 'پرسپکتیو کلاسیک', theta: 0.38, phi: 0.80, radius: 8.2, fov: 36, targetY: 0.06 },
  perspective: { name: 'پرسپکتیو کلاسیک', theta: 0.38, phi: 0.80, radius: 8.2, fov: 36, targetY: 0.06 },
  front: { name: 'روبرو', theta: 0.0, phi: 1.48, radius: 8.4, fov: 32, targetY: 0.2 },
  isometric: { name: 'ایزومتریک', theta: 0.72, phi: 0.92, radius: 9.8, fov: 26, targetY: 0.0 },
  top: { name: 'از بالا', theta: 0.05, phi: 0.42, radius: 9.4, fov: 34, targetY: 0.0 },
  hero_low: { name: 'زاویه لوکس', theta: -0.60, phi: 0.98, radius: 7.4, fov: 45, targetY: 0.08 }
};

export const SHOWCASE_SCENES = {
  fotoji: {
    name: 'فوتوجی',
    presetId: 'black_chrome',
    cameraPreset: 'chrome_low_left',
    layers: [
      {
        id: 'layer_fotoji',
        type: 'text',
        text: 'فوتوجی',
        fontId: 'lalezar',
        fontSize: 2.15,
        lineSpacing: 1.2,
        align: 'center',
        posX: 0,
        posY: 0,
        posZ: 0,
        scale: 1.0,
        rotX: -Math.PI * 0.5,
        rotY: 0,
        rotZ: 0,
        visible: true,
        ...cloneStyle(STYLE_PRESETS.black_chrome)
      }
    ]
  },
  i_love_3d: {
    name: 'I ♥ 3D',
    presetId: 'black_cream',
    cameraPreset: 'cream_perspective',
    layers: [
      {
        id: 'layer_i_heart',
        type: 'text',
        text: 'I ♥',
        fontId: 'merriweather',
        fontSize: 1.75,
        lineSpacing: 1.05,
        align: 'center',
        posX: -0.18,
        posY: 0.0,
        posZ: -1.08,
        scale: 1.0,
        rotX: -Math.PI * 0.5,
        rotY: 0,
        rotZ: 0,
        visible: true,
        ...cloneStyle(STYLE_PRESETS.black_cream)
      },
      {
        id: 'layer_3d',
        type: 'text',
        text: '3D',
        fontId: 'merriweather',
        fontSize: 2.35,
        lineSpacing: 1.05,
        align: 'center',
        posX: 0.14,
        posY: 0.0,
        posZ: 0.85,
        scale: 1.0,
        rotX: -Math.PI * 0.5,
        rotY: 0,
        rotZ: 0,
        visible: true,
        ...cloneStyle(STYLE_PRESETS.black_cream)
      }
    ]
  },
  morteza: {
    name: 'مرتضی جان',
    presetId: 'black_cream',
    cameraPreset: 'cream_perspective',
    layers: [
      {
        id: 'layer_morteza',
        type: 'text',
        text: 'مرتضی جان',
        fontId: 'lalezar',
        fontSize: 2.05,
        lineSpacing: 1.25,
        align: 'center',
        posX: 0,
        posY: 0,
        posZ: 0,
        scale: 1.0,
        rotX: -Math.PI * 0.5,
        rotY: 0,
        rotZ: 0,
        visible: true,
        ...cloneStyle(STYLE_PRESETS.black_cream)
      }
    ]
  },
  behnam_gold: {
    name: 'قاب طلایی',
    presetId: 'luxury_gold',
    cameraPreset: 'gold_top_left',
    layers: [
      {
        id: 'layer_behnam',
        type: 'text',
        text: 'بهنام',
        fontId: 'lalezar',
        fontSize: 2.45,
        lineSpacing: 1.1,
        align: 'center',
        posX: -0.1,
        posY: 0,
        posZ: -0.82,
        scale: 1.0,
        rotX: -Math.PI * 0.5,
        rotY: 0,
        rotZ: 0,
        visible: true,
        ...cloneStyle(STYLE_PRESETS.luxury_gold)
      },
      {
        id: 'layer_taj',
        type: 'text',
        text: 'تاج الدینی',
        fontId: 'vazirmatn',
        fontSize: 1.35,
        lineSpacing: 1.1,
        align: 'center',
        posX: 0.25,
        posY: 0,
        posZ: 1.05,
        scale: 1.0,
        rotX: -Math.PI * 0.5,
        rotY: 0,
        rotZ: 0,
        visible: true,
        ...cloneStyle(STYLE_PRESETS.luxury_gold)
      }
    ]
  }
};

export function cloneStyle(preset) {
  return {
    frontColor: preset.frontColor,
    frontAlpha: preset.frontAlpha ?? 1,
    frontMetalness: preset.frontMetalness ?? 0.20,
    frontRoughness: preset.frontRoughness ?? 0.12,
    clearcoat: preset.clearcoat ?? 1.0,
    clearcoatRoughness: preset.clearcoatRoughness ?? 0.04,
    sideColor: preset.sideColor,
    sideAlpha: preset.sideAlpha ?? 1,
    metalness: preset.metalness ?? 1.0,
    roughness: preset.roughness ?? 0.20,
    envMapIntensity: preset.envMapIntensity ?? 2.4,
    heartColor: preset.heartColor ?? '#ef232a',
    depth: preset.depth ?? 0.65,
    bevelSize: preset.bevelSize ?? 0.035,
    bevelThickness: preset.bevelThickness ?? 0.040,
    bevelSegments: preset.bevelSegments ?? 4,
    outlineEnabled: preset.outlineEnabled ?? false,
    outlineColor: preset.outlineColor ?? '#f5c74b',
    outlineSize: preset.outlineSize ?? 0.034,
    outlineMetalness: preset.outlineMetalness ?? 1.0,
    outlineRoughness: preset.outlineRoughness ?? 0.18,
    marble: preset.marble ?? false
  };
}
