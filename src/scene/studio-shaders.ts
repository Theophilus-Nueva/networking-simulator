import {
  BackSide, BufferAttribute, Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene,
  ShaderChunk, SphereGeometry, type Texture, type WebGLRenderer,
} from 'three'

let installed = false

const ORIG_DOT_NL = `\tfloat dotNL = saturate( dot( geometryNormal, directLight.direction ) );
\tvec3 irradiance = dotNL * directLight.color;`

const WRAP_DOT_NL = `\tfloat rawDotNL = dot( geometryNormal, directLight.direction );
\tfloat dotNL = saturate( rawDotNL );
\tfloat dotNLWrap = saturate( ( rawDotNL + 0.22 ) / 1.22 );
\tvec3 irradiance = dotNL * directLight.color;
\tvec3 diffuseIrradiance = mix( dotNL, dotNLWrap, 0.35 ) * directLight.color;`

const ORIG_DIRECT_DIFFUSE = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );'
const WRAP_DIRECT_DIFFUSE = 'reflectedLight.directDiffuse += diffuseIrradiance * diffuseBRDF * ( 1.0 - F );'

const ORIG_PCF_FIVE_TAP = `shadow = (
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
\t\t\t\t) * 0.2;`

const PCF_DUAL_PENUMBRA = `float sum = 0.0;
\t\t\t\tfloat wSum = 0.0;
\t\t\t\tfor ( int i = 0; i < 16; i ++ ) {
\t\t\t\t\tfloat w = 1.0 - 0.45 * ( float( i ) / 15.0 );
\t\t\t\t\tsum += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 16, phi ) * radius, shadowCoord.z ) ) * w;
\t\t\t\t\twSum += w;
\t\t\t\t}
\t\t\t\tshadow = clamp( sum / wSum, 0.0, 1.0 );`

/**
 * Patches Three.js built-in PBR and PCF shadow chunks once before shader compilation
 * to produce soft wrap diffuse lighting and a dual-radius PCF shadow penumbra.
 */
export function installStudioShaders() {
  if (installed) return
  installed = true

  if (
    ShaderChunk.lights_physical_pars_fragment.includes(ORIG_DOT_NL)
    && ShaderChunk.lights_physical_pars_fragment.includes(ORIG_DIRECT_DIFFUSE)
  ) {
    ShaderChunk.lights_physical_pars_fragment = ShaderChunk.lights_physical_pars_fragment
      .replace(ORIG_DOT_NL, WRAP_DOT_NL)
      .replace(ORIG_DIRECT_DIFFUSE, WRAP_DIRECT_DIFFUSE)
  }

  if (ShaderChunk.shadowmap_pars_fragment.includes(ORIG_PCF_FIVE_TAP)) {
    ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment
      .replace(ORIG_PCF_FIVE_TAP, PCF_DUAL_PENUMBRA)
  }

  // Gentle global saturation lift after tone mapping (Neutral tone mapping greys colours slightly).
  // Only tone-mapped materials get it, so unlit labels and LEDs keep their exact colours.
  if (!ShaderChunk.tonemapping_fragment.includes('SCENE_SATURATION')) {
    ShaderChunk.tonemapping_fragment += `
#if defined( TONE_MAPPING )
	const float SCENE_SATURATION = ${SCENE_SATURATION.toFixed(3)};
	float sceneLuma = dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
	gl_FragColor.rgb = max( mix( vec3( sceneLuma ), gl_FragColor.rgb, SCENE_SATURATION ), 0.0 );
#endif`
  }
}

/** Overall colour saturation for the 3D scene: 1 = unchanged. */
const SCENE_SATURATION = 1.16

/**
 * Generates a soft diffused studio PMREM environment map with a smooth sky-horizon-floor
 * gradient dome and four gentle bounce cards (no harsh point-source hotspots).
 */
export function createSoftStudioEnvironment(renderer: WebGLRenderer): Texture {
  const envScene = new Scene()

  const domeGeo = new SphereGeometry(24, 24, 16)
  const pos = domeGeo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const zenith = new Color(0xe4eefc)
  const horizon = new Color(0xdce2ea)
  const floor = new Color(0xc3cbd5)
  const c = new Color()

  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 24
    if (t >= 0) c.lerpColors(horizon, zenith, Math.min(1, t))
    else c.lerpColors(horizon, floor, Math.min(1, -t))
    c.toArray(colors, i * 3)
  }
  domeGeo.setAttribute('color', new BufferAttribute(colors, 3))
  const domeMat = new MeshBasicMaterial({ vertexColors: true, side: BackSide })
  envScene.add(new Mesh(domeGeo, domeMat))

  const cardGeo = new PlaneGeometry(1, 1)
  const cardMats: MeshBasicMaterial[] = []
  const addCard = (
    rgb: [number, number, number],
    at: [number, number, number],
    scale: [number, number],
  ) => {
    const mat = new MeshBasicMaterial({ color: new Color().setRGB(rgb[0], rgb[1], rgb[2]), side: DoubleSide })
    cardMats.push(mat)
    const m = new Mesh(cardGeo, mat)
    m.position.set(...at)
    m.scale.set(scale[0], scale[1], 1)
    m.lookAt(0, 0, 0)
    envScene.add(m)
  }

  // Overhead softbox, cool left fill, neutral-cool right fill, rear rim strip, and front upper bounce card
  addCard([1.52, 1.57, 1.64], [3, 18, 4], [22, 16])
  addCard([1.10, 1.24, 1.44], [-18, 8, -4], [18, 12])
  addCard([1.20, 1.25, 1.34], [18, 6, 4], [16, 10])
  addCard([1.35, 1.40, 1.48], [-2, 11, -18], [20, 7])
  addCard([1.44, 1.48, 1.55], [-2, 11, 18], [20, 7])
  // Near-black contrast cards so bare metals reflect crisp darks
  addCard([0.08, 0.08, 0.09], [20, 6, -12], [4, 14])
  addCard([0.08, 0.08, 0.09], [-20, 5, 10], [4, 14])
  addCard([0.12, 0.12, 0.14], [4, 1.5, 20], [10, 2.2])

  const pmrem = new PMREMGenerator(renderer)
  const rt = pmrem.fromScene(envScene, 0.05)

  pmrem.dispose()
  domeGeo.dispose()
  domeMat.dispose()
  cardGeo.dispose()
  for (const m of cardMats) m.dispose()

  return rt.texture
}
