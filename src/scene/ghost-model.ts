import { type Group, type Material, Mesh } from 'three'
import { Text } from 'troika-three-text'
import type { DeviceKind } from '../network/types'
import { buildDeviceDisplayModel } from './devices'

/** Opacity of translucent device "ghost" previews (rack mounting and hotbar placement). */
export const GHOST_OPACITY = 0.44

const ghostMatCache = new Map<Material, Material>()

const isDecalMat = (mat: Material) =>
  mat.transparent && 'map' in mat && Boolean((mat as { map?: unknown }).map)

const toGhostMat = (src: Material): Material => {
  const cached = ghostMatCache.get(src)
  if (cached) return cached
  const clone = src.clone()
  const isDecal = isDecalMat(src)
  clone.transparent = true
  clone.opacity = (src.transparent ? src.opacity : 1) * GHOST_OPACITY
  clone.depthWrite = !isDecal
  clone.needsUpdate = true
  ghostMatCache.set(src, clone)
  return clone
}

/** Builds a translucent, non-shadowing copy of the real device model, hidden until shown. */
export function buildGhostModel(kind: DeviceKind): Group {
  const { group } = buildDeviceDisplayModel(kind)
  group.traverse((o) => {
    if (o instanceof Text) {
      ;(o as Text & { fillOpacity: number }).fillOpacity = GHOST_OPACITY
      o.renderOrder = 3
      return
    }
    if (!(o instanceof Mesh)) return
    o.castShadow = false
    o.receiveShadow = false
    const decal = Array.isArray(o.material)
      ? o.material.some((m) => isDecalMat(m))
      : isDecalMat(o.material)
    o.material = Array.isArray(o.material)
      ? o.material.map((m) => toGhostMat(m))
      : toGhostMat(o.material)
    o.renderOrder = decal ? 2 : 1
  })
  group.visible = false
  return group
}
