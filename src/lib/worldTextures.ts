import * as THREE from 'three';

function configureRepeat(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createStonePathTexture(
  baseHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const base = new THREE.Color(baseHex);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${Math.max(0, r - 38)}, ${Math.max(0, g - 38)}, ${Math.max(0, b - 38)})`;
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 4;
  const cellH = 512 / rows;
  const cellW = 512 / cols;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : cellW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const jitter = ((row * 31 + col * 17) % 19) - 9;
      const x = col * cellW + offset + 3;
      const y = row * cellH + 3;
      const w = cellW - 6;
      const h = cellH - 6;

      const sr = Math.min(255, Math.max(0, r + jitter));
      const sg = Math.min(255, Math.max(0, g + jitter));
      const sb = Math.min(255, Math.max(0, b + jitter));
      ctx.fillStyle = `rgb(${sr}, ${sg}, ${sb})`;
      ctx.fillRect(x, y, w, h);

      // Subtle stone grain speckle
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x + 2, y + 2, w - 4, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.09)';
      ctx.fillRect(x + 2, y + h - 5, w - 4, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureRepeat(tex, 3, 24, maxAnisotropy, true);
}

export function createGroundTexture(
  primaryHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const c1 = new THREE.Color(primaryHex);
  const c2 = new THREE.Color(accentHex);

  ctx.fillStyle = `#${c1.getHexString()}`;
  ctx.fillRect(0, 0, 512, 512);

  // Organic layered natural mottling
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rad = 4 + rand() * 24;
    const mix = c1.clone().lerp(c2, rand() * 0.55);
    const shade = 0.85 + rand() * 0.3;
    ctx.fillStyle = `rgba(${Math.min(255, Math.round(mix.r * 255 * shade))}, ${Math.min(
      255,
      Math.round(mix.g * 255 * shade),
    )}, ${Math.min(255, Math.round(mix.b * 255 * shade))}, 0.24)`;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureRepeat(tex, 18, 18, maxAnisotropy, true);
}

export function createWaterBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 4) {
      const wave =
        Math.sin(x * 0.08 + y * 0.04) * 0.5 +
        Math.cos(y * 0.12 - x * 0.03) * 0.5;
      const v = Math.round(128 + wave * 42);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 4, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureRepeat(tex, 14, 14, maxAnisotropy, false);
}

export function createWoodPlankTexture(
  baseHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const base = new THREE.Color(baseHex);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${Math.max(0, r - 35)}, ${Math.max(0, g - 35)}, ${Math.max(0, b - 35)})`;
  ctx.fillRect(0, 0, 512, 512);

  const planks = 10;
  const plankH = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const delta = ((i * 23) % 18) - 9;
    ctx.fillStyle = `rgb(${Math.min(255, Math.max(0, r + delta))}, ${Math.min(
      255,
      Math.max(0, g + delta),
    )}, ${Math.min(255, Math.max(0, b + delta))})`;
    ctx.fillRect(0, i * plankH + 2, 512, plankH - 4);

    // Grain streaks
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, i * plankH + plankH * 0.35, 512, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, i * plankH + plankH * 0.65, 512, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  return configureRepeat(tex, 2, 16, maxAnisotropy, true);
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
