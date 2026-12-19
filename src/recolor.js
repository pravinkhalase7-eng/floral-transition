const PETAL_BASE_LIGHTNESS = 0.86;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;

  if (delta === 0) {
    return { h: 0, s: 0, l: lightness };
  }

  const saturation =
    lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);

  let hue = 0;
  switch (max) {
    case r:
      hue = (g - b) / delta + (g < b ? 6 : 0);
      break;
    case g:
      hue = (b - r) / delta + 2;
      break;
    default:
      hue = (r - g) / delta + 4;
      break;
  }

  return { h: hue / 6, s: saturation, l: lightness };
}

function hueToRgb(p, q, t) {
  let tone = t;
  if (tone < 0) tone += 1;
  if (tone > 1) tone -= 1;
  if (tone < 1 / 6) return p + (q - p) * 6 * tone;
  if (tone < 1 / 2) return q;
  if (tone < 2 / 3) return p + (q - p) * (2 / 3 - tone) * 6;
  return p;
}

function hslToRgb(h, s, l) {
  if (s === 0) {
    const gray = Math.round(l * 255);
    return [gray, gray, gray];
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, h) * 255),
    Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  ];
}

export function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  const value =
    normalized.length === 3
      ? normalized
          .split("")
          .map((char) => char + char)
          .join("")
      : normalized;
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

function greenAmount(r, g, b) {
  if (g < 90) return 0;
  const dominance = g - Math.max(r, b);
  return clamp((dominance - 18) / 42, 0, 1);
}

function whiteAmount(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const saturation = max === 0 ? 0 : (max - min) / max;
  const luminance = (r + g + b) / 3;
  if (luminance < 205) return 0;
  const lowSat = clamp((0.2 - saturation) / 0.14, 0, 1);
  const bright = clamp((luminance - 205) / 28, 0, 1);
  return lowSat * bright;
}

function recolorPetal(r, g, b, target) {
  const source = rgbToHsl(r, g, b);
  const targetHsl = rgbToHsl(target.r, target.g, target.b);
  const mappedLightness = clamp(
    targetHsl.l + (source.l - PETAL_BASE_LIGHTNESS) * 0.9,
    0.06,
    0.97,
  );
  const mappedSaturation = clamp(
    targetHsl.s * (0.72 + source.s * 0.45),
    0,
    1,
  );
  return hslToRgb(targetHsl.h, mappedSaturation, mappedLightness);
}

export function recolorImageData(imageData, hexColor) {
  const target = hexToRgb(hexColor);
  const pixels = imageData.data;

  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const green = greenAmount(r, g, b);
    const white = whiteAmount(r, g, b);
    const petal = clamp(1 - green - white, 0, 1);

    if (petal <= 0.01) continue;

    const [nr, ng, nb] = recolorPetal(r, g, b, target);
    pixels[i] = Math.round(r + (nr - r) * petal);
    pixels[i + 1] = Math.round(g + (ng - g) * petal);
    pixels[i + 2] = Math.round(b + (nb - b) * petal);
  }

  return imageData;
}
