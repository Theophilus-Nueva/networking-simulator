import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three'

let textureMaxAnisotropy = 8

/** Sets the anisotropic filtering level for all newly created canvas textures. */
export function setTextureMaxAnisotropy(max: number) {
  textureMaxAnisotropy = Math.max(1, max)
}

function canvas2d(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return { canvas, ctx: canvas.getContext('2d')! }
}

export function createOakWoodTexture() {
  const { canvas, ctx } = canvas2d(1024, 1024)
  // Light oak base, toned down from orange
  ctx.fillStyle = '#b28252';
  ctx.fillRect(0, 0, 1024, 1024);

  const plankCount = 8;
  const plankH = 1024 / plankCount;
  const tones = ['#bc8d5c', '#ab7a4c', '#b68655', '#a77648', '#bf9160', '#af7f4f', '#b88958', '#aa794a'];

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    ctx.fillStyle = tones[p % tones.length];
    ctx.fillRect(0, y0, 1024, plankH);

    // Subtle longitudinal wood grain fibers
    for (let g = 0; g < 65; g++) {
      const gy = y0 + (g / 65) * plankH + (Math.sin(p * 3.1 + g) * 2.2);
      ctx.strokeStyle = g % 3 === 0 ? 'rgba(120, 72, 24, 0.13)' : 'rgba(255, 212, 150, 0.13)';
      ctx.lineWidth = 0.8 + (g % 3) * 0.7;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      for (let x = 0; x <= 1024; x += 64) {
        const wave = Math.sin(x * 0.008 + p * 1.9 + g * 0.25) * 2.6;
        ctx.lineTo(x, gy + wave);
      }
      ctx.stroke();
    }

    // Occasional subtle oak knot
    if (p === 1 || p === 5) {
      const kx = p === 1 ? 310 : 740;
      const ky = y0 + plankH * 0.52;
      const grad = ctx.createRadialGradient(kx, ky, 2, kx, ky, 24);
      grad.addColorStop(0, 'rgba(122, 84, 44, 0.28)');
      grad.addColorStop(0.6, 'rgba(148, 106, 62, 0.12)');
      grad.addColorStop(1, 'rgba(148, 106, 62, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 28, 10, 0.05, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(115, 82, 48, 0.22)';
    ctx.fillRect(0, y0, 1024, 1.8);
    ctx.fillStyle = 'rgba(255, 248, 236, 0.28)';
    ctx.fillRect(0, y0 + 1.8, 1024, 1.2);
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(3.2, 1.6)
  tex.anisotropy = textureMaxAnisotropy
  tex.colorSpace = NoColorSpace
  return tex
}

/** Seamless flat-painted warm plaster drift map for workshop walls (zero per-pixel noise). */
export function createPlasterWallTexture(baseHex = '#e1e6ec', maxAnisotropy = textureMaxAnisotropy) {
  const S = 512
  const { canvas, ctx: g } = canvas2d(S, S)
  g.fillStyle = baseHex
  g.fillRect(0, 0, S, S)

  let seed = 19
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const U = (a: number, b: number) => a + (b - a) * r()
  const wrapBlotch = (x: number, y: number, rad: number, rgb: string, a: number) => {
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const bx = x + ox
        const by = y + oy
        if (bx + rad < 0 || bx - rad > S || by + rad < 0 || by - rad > S) continue
        const gr = g.createRadialGradient(bx, by, 0, bx, by, rad)
        gr.addColorStop(0, `rgba(${rgb},${a})`)
        gr.addColorStop(1, `rgba(${rgb},0)`)
        g.fillStyle = gr
        g.fillRect(bx - rad, by - rad, rad * 2, rad * 2)
      }
    }
  }

  for (let i = 0; i < 14; i++) {
    const light = r() > 0.45
    wrapBlotch(U(0, S), U(0, S), U(64, 155), light ? '250,252,255' : '186,196,208', U(0.04, 0.07))
  }

  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.anisotropy = maxAnisotropy
  tex.colorSpace = SRGBColorSpace
  return tex
}

export const WHITEBOARD_NODES = [
  { x: 24, y: 74, w: 92, h: 48, label: 'PC1', sub: '.10 /24', stroke: '#0284c7' },
  { x: 176, y: 74, w: 100, h: 48, label: 'Switch1', sub: 'VLAN 1', stroke: '#334155' },
  { x: 336, y: 74, w: 126, h: 48, label: 'C8200 Rtr', sub: 'GW .1 / WAN', stroke: '#0284c7' },
  { x: 24, y: 158, w: 92, h: 48, label: 'LAPTOP1', sub: '.20 Wi-Fi', stroke: '#10b981' },
  { x: 176, y: 158, w: 100, h: 48, label: 'AP1', sub: 'CAPWAP .6', stroke: '#0284c7' },
  { x: 336, y: 158, w: 126, h: 48, label: 'WLC1', sub: '2504 .5', stroke: '#0284c7' },
] as const

/** Tileable micro-perforated ventilation grid matching real network-gear sheet-metal vents. */
export function createVentGridTexture(alpha = 0.56) {
  const size = 64
  const { canvas, ctx } = canvas2d(size, size)
  ctx.clearRect(0, 0, size, size)
  const holes = [
    [16, 16],
    [48, 16],
    [32, 48],
    [0, 48],
    [64, 48],
  ] as const
  for (const [x, y] of holes) {
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.45})`
    ctx.beginPath()
    ctx.arc(x + 1.2, y + 1.2, 8.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = `rgba(30, 41, 59, ${alpha})`
    ctx.beginPath()
    ctx.arc(x, y, 8.0, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.anisotropy = textureMaxAnisotropy
  tex.colorSpace = SRGBColorSpace
  return tex
}

/** Crisp rounded-rectangle slot vent tile (1 slot per repeat, for orthogonal grid vents). */
export function createSlotVentTexture(alpha = 0.72) {
  const size = 64
  const { canvas, ctx } = canvas2d(size, size)
  ctx.clearRect(0, 0, size, size)
  const drawSlot = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.42})`
  drawSlot(13.5, 11.5, 39, 43, 8)
  ctx.fillStyle = `rgba(30, 41, 59, ${alpha})`
  drawSlot(12, 10, 38, 42, 8)
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.anisotropy = textureMaxAnisotropy
  tex.colorSpace = SRGBColorSpace
  return tex
}

/** Seamless flat-painted sealed concrete workshop floor with soft drift and crisp expansion joints. */
export function createWorkshopFloorTexture() {
  const size = 512
  const { canvas, ctx } = canvas2d(size, size)
  ctx.fillStyle = '#eef2f6'
  ctx.fillRect(0, 0, size, size)

  // Deterministic large-scale flat-painted tonal drift (zero per-pixel grain)
  let seed = 42
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const U = (a: number, b: number) => a + (b - a) * rnd()
  for (let i = 0; i < 10; i++) {
    const x = U(0, size)
    const y = U(0, size)
    const rad = U(70, 150)
    const rgb = rnd() > 0.45 ? '255, 255, 255' : '175, 188, 204'
    const alpha = U(0.04, 0.07)
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const bx = x + ox
        const by = y + oy
        if (bx + rad < 0 || bx - rad > size || by + rad < 0 || by - rad > size) continue
        const grad = ctx.createRadialGradient(bx, by, 0, bx, by, rad)
        grad.addColorStop(0, `rgba(${rgb}, ${alpha})`)
        grad.addColorStop(1, `rgba(${rgb}, 0)`)
        ctx.fillStyle = grad
        ctx.fillRect(bx - rad, by - rad, rad * 2, rad * 2)
      }
    }
  }

  // Clean concrete slab expansion seams with subtle bright bevel lip
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(size / 2 + 2, 0)
  ctx.lineTo(size / 2 + 2, size)
  ctx.moveTo(0, size / 2 + 2)
  ctx.lineTo(size, size / 2 + 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(140, 154, 174, 0.34)'
  ctx.lineWidth = 2
  ctx.strokeRect(1, 1, size - 2, size - 2)
  ctx.beginPath()
  ctx.moveTo(size / 2, 0)
  ctx.lineTo(size / 2, size)
  ctx.moveTo(0, size / 2)
  ctx.lineTo(size, size / 2)
  ctx.stroke()

  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(9, 7)
  tex.anisotropy = textureMaxAnisotropy
  tex.colorSpace = SRGBColorSpace
  return tex
}

/** High-DPI studio whiteboard surface with clean marker topology lines and node frames (text rendered as SDF vectors). */
export function createWhiteboardTexture() {
  const { canvas, ctx } = canvas2d(2048, 1024)
  ctx.scale(4, 4)
  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(0, 0, 512, 256)

  ctx.strokeStyle = '#cbd5e1'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(24, 46)
  ctx.lineTo(488, 46)
  ctx.stroke()

  // Wires
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(116, 98)
  ctx.lineTo(176, 98)
  ctx.moveTo(276, 98)
  ctx.lineTo(336, 98)
  ctx.moveTo(226, 122)
  ctx.lineTo(226, 158)
  ctx.moveTo(276, 182)
  ctx.lineTo(336, 182)
  ctx.stroke()

  // Dashed Wi-Fi arc from AP -> Laptop
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = '#10b981'
  ctx.beginPath()
  ctx.moveTo(176, 182)
  ctx.lineTo(116, 182)
  ctx.stroke()
  ctx.setLineDash([])

  for (const n of WHITEBOARD_NODES) {
    ctx.strokeStyle = n.stroke
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.roundRect(n.x, n.y, n.w, n.h, 8)
    ctx.stroke()
  }

  const tex = new CanvasTexture(canvas)
  tex.anisotropy = textureMaxAnisotropy
  tex.colorSpace = SRGBColorSpace
  return tex
}

/** Shared smooth radial glow falloff texture for lit device LEDs and indicators. */
export function createLedGlowTexture(): CanvasTexture {
  const S = 64
  const { canvas, ctx } = canvas2d(S, S)
  const c = S / 2
  const gr = ctx.createRadialGradient(c, c, 0, c, c, c)
  gr.addColorStop(0.0, 'rgba(255,255,255,1)')
  gr.addColorStop(0.18, 'rgba(255,255,255,0.62)')
  gr.addColorStop(0.42, 'rgba(255,255,255,0.22)')
  gr.addColorStop(0.72, 'rgba(255,255,255,0.05)')
  gr.addColorStop(1.0, 'rgba(255,255,255,0)')
  ctx.fillStyle = gr
  ctx.fillRect(0, 0, S, S)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}
