declare module 'troika-three-text' {
  import type { Mesh } from 'three'

  export class Text extends Mesh {
    text: string
    font: string | null
    fontSize: number
    color: number | string
    anchorX: number | 'left' | 'center' | 'right'
    anchorY: number | 'top' | 'top-baseline' | 'middle' | 'bottom-baseline' | 'bottom'
    textAlign: 'left' | 'right' | 'center' | 'justify'
    maxWidth: number
    sdfGlyphSize: number
    depthOffset: number
    letterSpacing: number
    lineHeight: number | 'normal'
    fontWeight: number | string
    sync(callback?: () => void): void
    dispose(): void
  }

  export function preloadFont(
    options: { font: string; characters?: string; sdfGlyphSize?: number },
    callback: () => void,
  ): void
}
