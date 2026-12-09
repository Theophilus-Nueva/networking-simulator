import {
  BackSide, BufferAttribute, BufferGeometry, Color, EdgesGeometry, Group, LineBasicMaterial, LineSegments, type Material,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, RingGeometry, SphereGeometry,
  TubeGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

interface Bucket { material: Material; cast: boolean; receive: boolean; geos: BufferGeometry[] }

let outlineMat: LineBasicMaterial | null = null
let cableOutlineMat: MeshBasicMaterial | null = null
const tmpSize = new Vector3()

/** Shared subtle crease/silhouette outline material with a tiny clip-space Z bias to avoid z-fighting. */
export function getOutlineMaterial(): LineBasicMaterial {
  if (!outlineMat) {
    outlineMat = new LineBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
    outlineMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
\tmvPosition = modelViewMatrix * mvPosition;
\tmvPosition.xyz += normalize( -mvPosition.xyz ) * 0.004;
\tgl_Position = projectionMatrix * mvPosition;`,
      )
    }
  }
  return outlineMat
}

/** Shared distance-adaptive inverted-hull hairline outline material for flexible and coiled cables. */
export function getCableOutlineMaterial(): MeshBasicMaterial {
  if (!cableOutlineMat) {
    cableOutlineMat = new MeshBasicMaterial({
      color: 0x334155,
      side: BackSide,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
    cableOutlineMat.customProgramCacheKey = () => 'cable-outline'
    cableOutlineMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
\tfloat dist = length( mvPosition.xyz );
\tvec3 viewNormal = normalize( normalMatrix * normal );
\tfloat thick = clamp( dist * 0.00048, 0.0020, 0.011 );
\tmvPosition.xyz += viewNormal * thick;
\tgl_Position = projectionMatrix * mvPosition;`,
      )
    }
  }
  return cableOutlineMat
}

function shouldOutline(geo: BufferGeometry, transformed: BufferGeometry, material: Material): boolean {
  if (material.transparent || material instanceof MeshBasicMaterial) return false
  if (geo instanceof PlaneGeometry || geo instanceof RingGeometry || geo instanceof SphereGeometry || geo instanceof TubeGeometry) {
    return false
  }
  if (!transformed.boundingBox) transformed.computeBoundingBox()
  const bb = transformed.boundingBox
  if (!bb) return false
  bb.getSize(tmpSize)
  const maxDim = Math.max(tmpSize.x, tmpSize.y, tmpSize.z)
  const minDim = Math.min(tmpSize.x, tmpSize.y, tmpSize.z)
  return maxDim >= 0.36 && minDim >= 0.022 && maxDim <= 42
}

/** Collects static parts and draws everything that shares a material in one call. */
export class StaticBatch {
  private buckets = new Map<string, Bucket>()
  private edgeGeos: BufferGeometry[] = []

  add(
    geo: BufferGeometry,
    material: Material,
    matrix: Matrix4,
    { cast = false, receive = false, outline = true } = {},
  ) {
    const key = `${material.uuid}|${cast}|${receive}`
    let b = this.buckets.get(key)
    if (!b) this.buckets.set(key, (b = { material, cast, receive, geos: [] }))
    const g = geo.clone().applyMatrix4(matrix)
    b.geos.push(g)

    if (outline && shouldOutline(geo, g, material)) {
      const edges = new EdgesGeometry(g, 28)
      if (edges.attributes.position && edges.attributes.position.count > 0) this.edgeGeos.push(edges)
      else edges.dispose()
    }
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

    if (this.edgeGeos.length > 0) {
      const lines = new LineSegments(mergeGeometries(this.edgeGeos), getOutlineMaterial())
      lines.matrixAutoUpdate = false
      lines.renderOrder = 1
      lines.raycast = () => {}
      group.add(lines)
      this.edgeGeos.forEach((g) => g.dispose())
      this.edgeGeos = []
    }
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
