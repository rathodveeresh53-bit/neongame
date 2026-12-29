import * as THREE from 'three';

export interface RoadTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export function createRoadTextures(): RoadTextureSet {
  const width = 512;
  const height = 1024;

  // Albedo map
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1020';
  ctx.fillRect(0, 0, width, height);

  // Subtle asphalt grain + wet streaks
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const v = 14 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 18})`;
    ctx.fillRect(x, y, 2, 2);
  }
  for (let i = 0; i < 28; i++) {
    const x = Math.random() * width;
    const w = 8 + Math.random() * 24;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(20, 30, 60, 0)');
    g.addColorStop(0.5, 'rgba(40, 62, 115, 0.22)');
    g.addColorStop(1, 'rgba(20, 30, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, height);
  }

  // Subtle micro-grid lines
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Emissive map (lane dividers, edge glow strips, subtle chevrons)
  const eCanvas = document.createElement('canvas');
  eCanvas.width = width;
  eCanvas.height = height;
  const eCtx = eCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, width, height);

  // Outer highway neon edges
  eCtx.fillStyle = '#ffffff';
  eCtx.shadowColor = '#ffffff';
  eCtx.shadowBlur = 14;
  eCtx.fillRect(14, 0, 12, height);
  eCtx.fillRect(width - 26, 0, 12, height);

  // Inner lane dividers (3 equal lanes across inner area)
  const innerLeft = 28;
  const innerWidth = width - 56;
  const div1 = innerLeft + innerWidth / 3;
  const div2 = innerLeft + (innerWidth * 2) / 3;

  eCtx.shadowBlur = 10;
  for (let y = 0; y < height; y += 128) {
    eCtx.fillRect(div1 - 4, y + 18, 8, 66);
    eCtx.fillRect(div2 - 4, y + 18, 8, 66);
  }

  // Faint forward chevrons down center lane
  eCtx.shadowBlur = 6;
  eCtx.strokeStyle = 'rgba(255,255,255,0.22)';
  eCtx.lineWidth = 5;
  for (let y = 64; y < height; y += 256) {
    const cx = width / 2;
    eCtx.beginPath();
    eCtx.moveTo(cx - 32, y + 26);
    eCtx.lineTo(cx, y - 6);
    eCtx.lineTo(cx + 32, y + 26);
    eCtx.stroke();
  }

  // Roughness map (glossy puddles vs rougher asphalt)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = width;
  rCanvas.height = height;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#8e8e8e';
  rCtx.fillRect(0, 0, width, height);
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const rx = 20 + Math.random() * 55;
    const ry = 40 + Math.random() * 140;
    const grad = rCtx.createRadialGradient(x, y, 4, x, y, ry);
    grad.addColorStop(0, '#1e1e1e');
    grad.addColorStop(1, 'rgba(142,142,142,0)');
    rCtx.save();
    rCtx.translate(x, y);
    rCtx.scale(rx / ry, 1);
    rCtx.translate(-x, -y);
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(x, y, ry, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  }

  const configure = (c: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: configure(canvas, true),
    emissiveMap: configure(eCanvas, true),
    roughnessMap: configure(rCanvas, false),
  };
}

export function createBuildingWindowTexture(palette: string[], seed = 1): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#060812';
  ctx.fillRect(0, 0, width, height);

  let s = seed * 9973;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const cols = 8;
  const rows = 24;
  const padX = 8;
  const padY = 6;
  const cellW = width / cols;
  const cellH = height / rows;

  for (let r = 0; r < rows; r++) {
    const floorBand = rand() > 0.85;
    for (let c = 0; c < cols; c++) {
      const lit = floorBand ? rand() > 0.3 : rand() > 0.56;
      if (!lit) {
        ctx.fillStyle = '#0e1428';
        ctx.fillRect(c * cellW + padX / 2, r * cellH + padY / 2, cellW - padX, cellH - padY);
        continue;
      }
      const color = palette[Math.floor(rand() * palette.length)];
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.35 + rand() * 0.65;
      ctx.fillRect(c * cellW + padX / 2, r * cellH + padY / 2, cellW - padX, cellH - padY);
    }
  }
  ctx.globalAlpha = 1;

  // Vertical trim lights
  const trimColor = palette[0];
  ctx.fillStyle = trimColor;
  ctx.globalAlpha = 0.7;
  ctx.fillRect(0, 0, 3, height);
  ctx.fillRect(width - 3, 0, 3, height);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBillboardTexture(title: string, sub: string, color: string): THREE.CanvasTexture {
  const width = 512;
  const height = 220;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#070a1c');
  grad.addColorStop(1, '#120a26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 2);
  }

  // Glowing border
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  // Corner accents
  ctx.fillStyle = color;
  ctx.fillRect(22, 22, 54, 6);
  ctx.fillRect(width - 76, height - 28, 54, 6);

  // Title text
  ctx.font = '900 66px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = color;
  ctx.shadowBlur = 22;
  ctx.fillText(title, width / 2, height * 0.44);

  // Subtext
  ctx.font = '700 28px Rajdhani, sans-serif';
  ctx.fillStyle = color;
  ctx.shadowBlur = 12;
  ctx.fillText(sub, width / 2, height * 0.74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHazardStripeTexture(baseColor = '#ffaa00', darkColor = '#16161c'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = darkColor;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = baseColor;
  const stripeW = 32;
  for (let x = -size; x < size * 2; x += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + stripeW, 0);
    ctx.lineTo(x + stripeW - size, size);
    ctx.lineTo(x - size, size);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#020410');
  grad.addColorStop(0.55, '#0b0a28');
  grad.addColorStop(0.82, '#240f4b');
  grad.addColorStop(1, '#4c1662');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle stars on upper half
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.62;
    const r = Math.random() < 0.12 ? 1.8 : 0.9;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.65})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlowCircleTexture(color = '#ffffff'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, color);
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
