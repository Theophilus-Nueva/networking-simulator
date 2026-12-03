import {
  BufferAttribute, BufferGeometry, Color, Group, type Material, Matrix4, Mesh, MeshStandardMaterial, type Object3D,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

interface Bucket { material: Material; cast: boolean; receive: boolean; geos: BufferGeometry[] }

/** Collects static parts and draws everything that shares a material in one call. */
export class StaticBatch {
  private buckets = new Map<string, Bucket>()

  add(geo: BufferGeometry, material: Material, matrix: Matrix4, { cast = false, receive = false } = {}) {
    const key = `${material.uuid}|${cast}|${receive}`
    let b = this.buckets.get(key)
    if (!b) this.buckets.set(key, (b = { material, cast, receive, geos: [] }))
    b.geos.push(geo.clone().applyMatrix4(matrix))
  }

  /** Adds every mesh under `root`, using its world transform. */
  addTree(root: Object3D) {
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      if (o instanceof Mesh) this.add(o.geometry, o.material, o.matrixWorld, { cast: o.castShadow, receive: o.receiveShadow })
    })
  }

  build(): Group {
    const group = new Group()
    for (const { material, cast, receive, geos } of this.buckets.values()) {
      const mesh = new Mesh(mergeGeometries(geos), material)
      mesh.castShadow = cast
      mesh.receiveShadow = receive
      mesh.matrixAutoUpdate = false
      group.add(mesh)
      geos.forEach((g) => g.dispose())
    }
    this.buckets.clear()
    return group
  }
}

/** Paints a whole geometry one color so differently colored parts can share a material. */
export function tint(geo: BufferGeometry, hex: number): BufferGeometry {
  const c = new Color(hex)
  const n = geo.attributes.position.count
  const data = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(data, i * 3)
  return geo.setAttribute('color', new BufferAttribute(data, 3))
}

const cache = new Map<string, MeshStandardMaterial>()
/** Shared standard material: identical settings return the same instance. */
export function std(color: number, roughness: number, metalness = 0): MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}`
  let m = cache.get(key)
  if (!m) cache.set(key, (m = new MeshStandardMaterial({ color, roughness, metalness, dithering: true })))
  return m
}
