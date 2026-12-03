import { CanvasTexture, NoColorSpace, RepeatWrapping } from 'three'

function canvas2d(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return { canvas, ctx: canvas.getContext('2d')! }
}

export function createOakWoodTexture() {
  const { canvas, ctx } = canvas2d(1024, 1024)
  // Warm light oak base
  ctx.fillStyle = '#c5823f';
  ctx.fillRect(0, 0, 1024, 1024);

  const plankCount = 8;
  const plankH = 1024 / plankCount;
  const tones = ['#cf8d49', '#bd7a3a', '#c98642', '#b97636', '#d1914e', '#c17f3d', '#cb8945', '#bc7938'];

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
  tex.anisotropy = 8
  tex.colorSpace = NoColorSpace
  return tex
}

export const LABEL_W = 160
export const LABEL_H = 56

/** One texture holding every port label, one per row. */
export function createLabelAtlas(labels: { text: string; blue: boolean }[]) {
  const { canvas, ctx } = canvas2d(LABEL_W, LABEL_H * labels.length)
  const tex = new CanvasTexture(canvas)
  tex.anisotropy = 4
  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.font = '600 28px "JetBrains Mono Variable", "JetBrains Mono", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    labels.forEach(({ text, blue }, i) => {
      ctx.fillStyle = blue ? '#0284c7' : '#475569'
      ctx.fillText(text, LABEL_W / 2, (i + 0.5) * LABEL_H)
    })
    tex.needsUpdate = true
  }
  draw()
  return { tex, draw }
}

/** Tileable micro-perforated ventilation grid matching real Cisco sheet-metal vents. */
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
  tex.anisotropy = 8
  tex.colorSpace = NoColorSpace
  return tex
}

/** Tileable sealed concrete / epoxy workshop floor with faint expansion joints. */
export function createWorkshopFloorTexture() {
  const size = 512
  const { canvas, ctx } = canvas2d(size, size)
  ctx.fillStyle = '#dfe4ea'
  ctx.fillRect(0, 0, size, size)

  // Deterministic subtle concrete aggregate speckles
  let seed = 42
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * size
    const y = rnd() * size
    const r = 0.6 + rnd() * 1.8
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(148, 163, 184, 0.14)' : 'rgba(255, 255, 255, 0.18)'
    ctx.fillRect(x, y, r, r)
  }

  // Faint concrete slab expansion seams
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)'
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
  tex.anisotropy = 8
  tex.colorSpace = NoColorSpace
  return tex
}

/** Studio whiteboard surface with clean sketched network topology diagram. */
export function createWhiteboardTexture() {
  const { canvas, ctx } = canvas2d(512, 256)
  ctx.fillStyle = '#f8fafc'
  ctx.fillRect(0, 0, 512, 256)

  // Title
  ctx.fillStyle = '#1e293b'
  ctx.font = '600 18px "Inter Variable", "Inter", system-ui, sans-serif'
  ctx.fillText('LAB TOPOLOGY · 192.168.1.0/24', 24, 34)
  ctx.strokeStyle = '#cbd5e1'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(24, 46)
  ctx.lineTo(488, 46)
  ctx.stroke()

  // Nodes & links in clean marker strokes
  const boxNode = (x: number, y: number, w: number, h: number, label: string, sub: string, stroke: string) => {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 8)
    ctx.stroke()
    ctx.fillStyle = '#0f172a'
    ctx.font = '600 13px "JetBrains Mono Variable", monospace'
    ctx.fillText(label, x + 10, y + 20)
    ctx.fillStyle = '#475569'
    ctx.font = '500 10px "JetBrains Mono Variable", monospace'
    ctx.fillText(sub, x + 10, y + 36)
  }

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

  boxNode(24, 74, 92, 48, 'PC1', '.10 /24', '#0284c7')
  boxNode(176, 74, 100, 48, 'Switch1', 'VLAN 1', '#334155')
  boxNode(336, 74, 126, 48, 'C8200 Rtr', 'GW .1 / WAN', '#0284c7')
  boxNode(24, 158, 92, 48, 'LAPTOP1', '.20 Wi-Fi', '#10b981')
  boxNode(176, 158, 100, 48, 'AP1', 'CAPWAP .6', '#0284c7')
  boxNode(336, 158, 126, 48, 'WLC1', '2504 .5', '#0284c7')

  ctx.fillStyle = '#64748b'
  ctx.font = '500 11px "JetBrains Mono Variable", monospace'
  ctx.fillText('Console: PC-USB -> Switch/Router CON (9600 8N1)', 24, 234)

  const tex = new CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}

/** Sunlit outdoor campus/skyline landscape painted onto workshop window panes. */
export function createWindowViewTexture(variant: 'back' | 'side' = 'back') {
  const W = 1024
  const H = 768
  const { canvas, ctx } = canvas2d(W, H)

  // Clear daytime sky fading smoothly into warm sunlit horizon
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72)
  sky.addColorStop(0, '#6db7ec')
  sky.addColorStop(0.55, '#b9def8')
  sky.addColorStop(1, '#f4f1e6')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)

  // Soft afternoon sun bloom
  const sx = variant === 'back' ? W * 0.24 : W * 0.72
  const sy = H * 0.22
  const sun = ctx.createRadialGradient(sx, sy, 12, sx, sy, 230)
  sun.addColorStop(0, 'rgba(255, 252, 235, 0.92)')
  sun.addColorStop(0.35, 'rgba(255, 248, 220, 0.38)')
  sun.addColorStop(1, 'rgba(255, 248, 220, 0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, W, H)

  // Soft cumulus clouds
  const drawCloud = (cx: number, cy: number, scale: number) => {
    const puffs: [number, number, number][] = [
      [-64, 14, 34],
      [-24, -8, 44],
      [26, -12, 48],
      [72, 10, 36],
      [0, 18, 40],
    ]
    ctx.fillStyle = 'rgba(226, 236, 247, 0.65)'
    for (const [dx, dy, r] of puffs) {
      ctx.beginPath()
      ctx.arc(cx + dx * scale, cy + (dy + 9) * scale, r * scale, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'
    for (const [dx, dy, r] of puffs) {
      ctx.beginPath()
      ctx.arc(cx + dx * scale, cy + dy * scale, r * scale, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  if (variant === 'back') {
    drawCloud(310, 175, 1.15)
    drawCloud(760, 140, 0.95)
    drawCloud(560, 250, 0.8)
  } else {
    drawCloud(250, 160, 1.05)
    drawCloud(680, 210, 1.1)
  }

  // Far hazy blue-slate ridge
  ctx.fillStyle = '#c5d4e2'
  ctx.beginPath()
  ctx.moveTo(0, H)
  ctx.lineTo(0, H * 0.58)
  for (let x = 0; x <= W; x += 48) {
    const h = Math.sin(x * 0.006 + (variant === 'back' ? 0.5 : 2.2)) * 28 + Math.cos(x * 0.013) * 12
    ctx.lineTo(x, H * 0.58 + h)
  }
  ctx.lineTo(W, H)
  ctx.closePath()
  ctx.fill()

  // Midground gentle green-gray hillside
  ctx.fillStyle = '#9bb2a7'
  ctx.beginPath()
  ctx.moveTo(0, H)
  ctx.lineTo(0, H * 0.67)
  for (let x = 0; x <= W; x += 40) {
    const h = Math.cos(x * 0.007 + (variant === 'back' ? 1.4 : 0.2)) * 20
    ctx.lineTo(x, H * 0.67 + h)
  }
  ctx.lineTo(W, H)
  ctx.closePath()
  ctx.fill()

  // Architectural silhouettes (distant campus/city skyline on back, campus roofs + radio tower on side)
  if (variant === 'back') {
    const buildings: [number, number, number, string][] = [
      [85, 76, 130, '#8ea2b4'],
      [175, 62, 165, '#9badbe'],
      [252, 88, 120, '#869bad'],
      [410, 74, 150, '#96a8b9'],
      [496, 94, 190, '#7f93a6'],
      [602, 70, 140, '#92a5b6'],
      [740, 82, 170, '#8498aa'],
      [840, 68, 125, '#99abb9'],
    ]
    for (const [bx, bw, bh, col] of buildings) {
      const by = H * 0.72 - bh
      ctx.fillStyle = col
      ctx.fillRect(bx, by, bw, bh + 90)
      ctx.fillStyle = 'rgba(240, 248, 255, 0.32)'
      for (let wy = by + 16; wy < H * 0.70; wy += 18) {
        for (let wx = bx + 10; wx < bx + bw - 14; wx += 16) {
          ctx.fillRect(wx, wy, 7, 9)
        }
      }
    }
  } else {
    // Distant telecom / microwave tower silhouette + low campus roofs
    const tx = W * 0.34
    ctx.strokeStyle = '#7b8fa1'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(tx - 24, H * 0.70)
    ctx.lineTo(tx, H * 0.36)
    ctx.lineTo(tx + 24, H * 0.70)
    ctx.stroke()
    ctx.lineWidth = 1.8
    for (const yFrac of [0.46, 0.55, 0.63]) {
      const hw = ((yFrac - 0.36) / 0.34) * 24
      ctx.beginPath()
      ctx.moveTo(tx - hw, H * yFrac)
      ctx.lineTo(tx + hw, H * yFrac)
      ctx.stroke()
    }
    for (const [bx, bw, bh, col] of [
      [120, 140, 95, '#869bad'],
      [540, 165, 110, '#8fa3b4'],
      [735, 130, 85, '#8195a7'],
    ] as const) {
      ctx.fillStyle = col
      ctx.fillRect(bx, H * 0.73 - bh, bw, bh + 90)
    }
  }

  // Lush sunlit tree canopy & foreground lawn along bottom window sill
  ctx.fillStyle = '#5c7f63'
  ctx.fillRect(0, H * 0.76, W, H * 0.24)
  for (let i = 0; i < 24; i++) {
    const cx = (i / 23) * W + ((i % 2) * 18 - 9)
    const r = 46 + (i % 4) * 14
    const cy = H * 0.76 + ((i % 3) - 1) * 12
    ctx.fillStyle = i % 3 === 0 ? '#678d6e' : i % 3 === 1 ? '#53755a' : '#739978'
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
    // Warm sunlit upper foliage highlight
    ctx.fillStyle = 'rgba(187, 224, 152, 0.22)'
    ctx.beginPath()
    ctx.arc(cx - r * 0.16, cy - r * 0.22, r * 0.65, 0, Math.PI * 2)
    ctx.fill()
  }

  // Subtle diagonal daylight glass reflection
  ctx.fillStyle = 'rgba(255, 255, 255, 0.11)'
  ctx.beginPath()
  ctx.moveTo(W * 0.12, 0)
  ctx.lineTo(W * 0.28, 0)
  ctx.lineTo(W * 0.06, H)
  ctx.lineTo(0, H)
  ctx.closePath()
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(W * 0.56, 0)
  ctx.lineTo(W * 0.64, 0)
  ctx.lineTo(W * 0.42, H)
  ctx.lineTo(W * 0.34, H)
  ctx.closePath()
  ctx.fill()

  const tex = new CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}
