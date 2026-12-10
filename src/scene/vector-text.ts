import monoFontUrl from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff?url'
import { MeshBasicMaterial, type Matrix4 } from 'three'
import { Text } from 'troika-three-text'

/** Unlit, un-tone-mapped label ink, so exposure and studio lighting can't wash the text out. */
const textInk = new MeshBasicMaterial({ toneMapped: false })

export interface VectorTextOptions {
  text: string
  fontSize: number
  blue?: boolean
  color?: number
  anchorX?: 'left' | 'center' | 'right'
  anchorY?: 'top' | 'middle' | 'bottom'
  textAlign?: 'left' | 'center' | 'right'
  maxWidth?: number
  letterSpacing?: number
  matrix?: Matrix4
  position?: [number, number, number]
  rotation?: [number, number, number]
}

let onSync: (() => void) | null = null

/** Registers the render invalidator called when async SDF glyph textures finish building. */
export function setVectorTextInvalidator(fn: (() => void) | null) {
  onSync = fn
}

/** Creates a resolution-independent SDF vector label using JetBrains Mono. */
export function createVectorText(opts: VectorTextOptions): Text {
  const t = new Text()
  t.text = opts.text
  t.font = monoFontUrl
  t.fontSize = opts.fontSize
  t.material = textInk
  t.color = opts.color ?? (opts.blue ? 0x075985 : 0x0b0f17)
  t.anchorX = opts.anchorX ?? 'center'
  t.anchorY = opts.anchorY ?? 'middle'
  t.textAlign = opts.textAlign ?? (t.anchorX === 'left' ? 'left' : t.anchorX === 'right' ? 'right' : 'center')
  t.sdfGlyphSize = 64
  t.depthOffset = -1
  if (opts.maxWidth !== undefined) t.maxWidth = opts.maxWidth
  if (opts.letterSpacing !== undefined) t.letterSpacing = opts.letterSpacing

  if (opts.matrix) {
    opts.matrix.decompose(t.position, t.quaternion, t.scale)
  } else {
    if (opts.position) t.position.set(...opts.position)
    if (opts.rotation) t.rotation.set(...opts.rotation)
  }

  t.sync(() => onSync?.())
  return t
}
