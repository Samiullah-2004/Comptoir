import {
  BackSide, BufferGeometry, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector3, type Material, type Object3D, type Plane,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ball, deform, lathe, paint, spindle, sweep, type Point } from './shapes'

/** Measured in his own units: he stands on 0 and his hat ends near 3.3. */
const HEAD_Y = 1.8
const HEAD = { x: 0.82, y: 0.7, z: 0.72 }
const SHOULDER: Point = [0.41, 1.05, 0]
const UPPER = 0.33
const FORE = 0.31

/** Shared with stage.ts, which moves the eyes and eyebrows. */
export const EYE_X = 0.3
export const EYE_Y = 0.01
export const BROW_Y = 0.255

const INK = '#3A0A18'
const SKIN = '#FFD0A8'
const WHITE = '#FFFDF9'
const BURGUNDY = '#A01A3C'
const MUSTARD = '#EFB73A'
const HAIR = '#5B2A1C'

/** Chubbier towards the chin. */
const chub = (y: number) => 1 - y * 0.11
/** How far forward the face is at this spot. */
const faceZ = (x: number, y: number) => HEAD.z * chub(y) * Math.sqrt(Math.max(0, 1 - (x / (HEAD.x * chub(y))) ** 2 - (y / HEAD.y) ** 2))
const onFace = (x: number, y: number, out = 0): Point => [x, y, faceZ(x, y) + out]

/** Half the width of the torso at a height. */
const TORSO: [number, number][] = [[0, 0.4], [0.36, 0.42], [0.51, 0.52], [0.555, 0.68], [0.53, 0.86], [0.45, 1.03], [0.33, 1.17], [0.16, 1.24], [0, 1.25]]
const TORSO_DEPTH = 0.9
function torsoAt(y: number) {
  const i = Math.max(1, TORSO.findIndex(([, h]) => h >= y))
  const [[r0, y0], [r1, y1]] = [TORSO[i - 1], TORSO[i]]
  const t = (y - y0) / (y1 - y0)
  return r0 + (r1 - r0) * t * (2 - t) ** (r1 > r0 ? 1 : 0)
}

export interface Arm { side: 1 | -1; upper: Object3D; fore: Object3D; hand: Object3D }
export interface Chef {
  root: Group
  /** Everything above the legs. */
  body: Group
  head: Group
  hat: Group
  eyes: Group[]
  happyEyes: Group
  brows: Object3D[]
  mouth: Group
  arms: [right: Arm, left: Arm]
  pizza: Group
  shadow: Mesh
  /** Cuts off everything behind the counter. The hands stay whole, as they rest on top of it. */
  setCounter: (plane: Plane | null) => void
  dispose: () => void
}

/**
 * Hands the page back every few milliseconds. Built in one go he takes a quarter of a second
 * on a laptop, and everything else on the page would stand still for it.
 */
function breather() {
  let began = performance.now()
  return async () => {
    if (performance.now() - began < 5) return
    await new Promise<void>((resolve) => { setTimeout(resolve, 12) })
    began = performance.now()
  }
}

export async function buildChef(): Promise<Chef> {
  const breathe = breather()
  const materials: Material[] = []
  const geometries = new Set<BufferGeometry>()
  const behindCounter: Material[] = []

  function keep<M extends Material>(material: M, hand = false) {
    materials.push(material)
    if (!hand) behindCounter.push(material)
    return material
  }

  /** Smooth like a vinyl toy, with a warm light from behind along its edges. */
  function vinyl(color: string, { rough = 0.62, rim = 0.5, hand = false, double = false } = {}) {
    const material = keep(new MeshStandardMaterial({ color, roughness: rough, vertexColors: true, side: double ? DoubleSide : 0 }), hand)
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float edge = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0);
        outgoingLight += vec3(1.0, 0.66, 0.36) * edge * ${rim.toFixed(2)} * smoothstep(-0.5, 0.7, normal.y + abs(normal.x) * 0.5) * (0.35 + diffuseColor.rgb);
        #include <opaque_fragment>`)
    }
    material.customProgramCacheKey = () => `vinyl${rim}`
    return material
  }

  function inkLine(hand = false) {
    const material = keep(new MeshBasicMaterial({ color: INK, side: BackSide }), hand)
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.024;')
    }
    // Basic materials have no normals unless they are asked for, and the line is drawn along them.
    material.customProgramCacheKey = () => 'ink'
    return material
  }
  const ink = inkLine()
  const handInk = inkLine(true)

  const skin = vinyl(SKIN, { rough: 0.55, rim: 0.45 })
  const handSkin = vinyl(SKIN, { rough: 0.55, rim: 0.45, hand: true })
  const white = vinyl(WHITE, { rim: 0.3 })
  const handWhite = vinyl(WHITE, { rim: 0.3, hand: true })
  const burgundy = vinyl(BURGUNDY, { rough: 0.6, rim: 0.9 })
  const handBurgundy = vinyl(BURGUNDY, { rough: 0.6, rim: 0.9, hand: true })
  const apronCloth = vinyl(BURGUNDY, { rough: 0.7, rim: 0.8, double: true })
  const mustard = vinyl(MUSTARD, { rough: 0.35, rim: 0.5 })
  const hair = vinyl(HAIR, { rough: 0.5, rim: 0.8 })
  const trousers = vinyl('#8A5A64', { rough: 0.8, rim: 0.8 })
  const nose = vinyl('#F5A987', { rough: 0.45, rim: 0.4 })

  /** Parts waiting to be joined: one mesh for each group and material, or this would be over a hundred drawings a frame. */
  const parts = new Map<Object3D, Map<Material, BufferGeometry[]>>()
  function add(parent: Object3D, geometry: BufferGeometry, material: Material, { line = true, at = [0, 0, 0] as Point } = {}) {
    if (!geometry.getAttribute('color')) paint(geometry, () => {})
    geometry.deleteAttribute('uv')
    geometry.translate(...at)
    const group = parts.get(parent) ?? new Map<Material, BufferGeometry[]>()
    parts.set(parent, group)
    for (const m of line ? [material, behindCounter.includes(material) ? ink : handInk] : [material]) group.set(m, [...(group.get(m) ?? []), geometry])
  }
  async function join() {
    for (const [parent, group] of parts) for (const [material, list] of group) {
      await breathe()
      const geometry = list.length === 1 ? list[0].clone() : mergeGeometries(list)
      geometries.add(geometry)
      parent.add(new Mesh(geometry, material))
    }
    for (const group of parts.values()) for (const list of group.values()) list.forEach((g) => g.dispose())
  }

  const root = new Group()
  const body = new Group()
  root.add(body)

  // Legs and shoes
  for (const side of [-1, 1]) {
    add(root, new CapsuleGeometry(0.17, 0.3, 6, 20).translate(side * 0.235, 0.34, 0), trousers)
    const shoe = deform(ball(0.215, 0.19, 0.31), (p) => { p.y = Math.max(p.y, -0.1); if (p.z < 0) p.z *= 0.72 })
    add(root, shoe, mustard, { at: [side * 0.255, 0.1, 0.1] })
  }

  await breathe()

  // Jacket
  const torso = lathe(TORSO).scale(1, 1, TORSO_DEPTH)
  add(body, torso, white)
  const front = (x: number, y: number, out = 0): Point => {
    const r = torsoAt(y)
    return [x, y, TORSO_DEPTH * Math.sqrt(Math.max(0, r * r - x * x)) + out]
  }
  for (const y of [0.99, 0.84]) for (const x of [-0.21, 0.21]) add(body, ball(0.052, 0.052, 0.036, 16), mustard, { at: front(x, y, 0.012) })

  await breathe()

  // Apron: a wrap around the front, with a mustard hem.
  const wrap = 1.32
  const APRON_TOP = 0.71
  const apronEdge = (u: number) => 0.35 + 0.17 * Math.abs(u) ** 5
  const apronPoint = (u: number, v: number): Point => {
    const a = u * wrap
    const y = APRON_TOP + (apronEdge(u) - APRON_TOP) * v
    const r = Math.max(torsoAt(Math.max(0.6, y)), 0.53) + 0.035 + 0.05 * v + 0.012 * Math.cos(a * 9) * v
    return [Math.sin(a) * r, y, Math.cos(a) * r * TORSO_DEPTH]
  }
  const cloth = new PlaneGeometry(1, 1, 40, 12)
  const uv = cloth.getAttribute('uv')
  const flat = cloth.getAttribute('position')
  for (let i = 0; i < flat.count; i++) flat.setXYZ(i, ...apronPoint(uv.getX(i) * 2 - 1, 1 - uv.getY(i)))
  cloth.computeVertexNormals()
  add(body, cloth, apronCloth, { line: false })
  const hem = Array.from({ length: 31 }, (_, i) => apronPoint(i / 15 - 1, 1))
  add(body, sweep([apronPoint(-1, 0.1), apronPoint(-1, 0.55), ...hem, apronPoint(1, 0.55), apronPoint(1, 0.1)], () => 0.022, 90, 8), mustard, { line: false })
  const band = new TorusGeometry(torsoAt(APRON_TOP) + 0.004, 0.045, 12, 48).rotateX(Math.PI / 2).scale(1, 0.95, TORSO_DEPTH)
  add(body, band, burgundy, { line: false, at: [0, APRON_TOP, 0] })
  for (const side of [-1, 1]) add(body, sweep([[0, 0.71, -0.53], [side * 0.16, 0.79, -0.6], [side * 0.2, 0.66, -0.6], [0, 0.7, -0.54]], spindle(0.05), 18, 8), burgundy)

  await breathe()

  // Neckerchief
  add(body, new TorusGeometry(0.33, 0.105, 14, 40).rotateX(Math.PI / 2 + 0.12).scale(1.06, 0.85, 0.98), burgundy, { at: [0, 1.16, 0.02] })
  for (const side of [-1, 1]) {
    const tail = sweep([[side * 0.01, 1.08, 0.44], [side * 0.05, 1.0, 0.52], [side * 0.1, 0.9, 0.55]], (t) => 0.028 + 0.045 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) * (t > 0.94 ? (1 - t) * 14 + 0.12 : 1), 18, 10)
    add(body, tail, burgundy)
  }
  add(body, ball(0.082, 0.07, 0.07, 18), burgundy, { at: [0, 1.09, 0.44] })

  await breathe()

  // Head
  const head = new Group()
  head.position.y = HEAD_Y
  body.add(head)
  const skull = deform(new SphereGeometry(1, 56, 42), (p) => {
    p.multiply(new Vector3(HEAD.x, HEAD.y, HEAD.z))
    p.x *= chub(p.y)
    p.z *= chub(p.y)
  })
  // Rosy cheeks, soft at the edges.
  const rosy = new Color('#F0606A')
  const skinColour = new Color(SKIN)
  rosy.setRGB(rosy.r / skinColour.r, rosy.g / skinColour.g, rosy.b / skinColour.b)
  paint(skull, (p, _n, out) => {
    const d = Math.hypot((Math.abs(p.x) - 0.5) / 0.17, (p.y + 0.2) / 0.115)
    if (p.z > 0) out.lerp(rosy, 0.72 * Math.exp(-d * d))
  })
  add(head, skull, skin)
  for (const side of [-1, 1]) {
    add(head, ball(0.1, 0.13, 0.085, 18), skin, { at: [side * 0.83, -0.09, -0.04] })
    add(head, sweep([onSide(side, 0.4), onSide(side, 0.18), onSide(side, -0.04)], (t) => 0.085 * (1 - t) ** 0.6 + 0.004, 14, 10), hair)
  }
  function onSide(side: number, y: number): Point {
    return [side * HEAD.x * chub(y) * Math.sqrt(1 - (y / HEAD.y) ** 2) * 0.965, y, 0.14]
  }
  await breathe()
  const back = deform(new SphereGeometry(1, 40, 26, Math.PI * 1.03, Math.PI * 0.94, 0, Math.PI * 0.72), (p) => {
    p.multiply(new Vector3(HEAD.x, HEAD.y, HEAD.z)).multiplyScalar(1.045)
    p.x *= chub(p.y)
    p.z *= chub(p.y)
  })
  add(head, back, hair)
  add(head, sweep([onFace(-0.2, 0.42), onFace(-0.06, 0.34, 0.03), onFace(0.08, 0.31, 0.04), onFace(0.13, 0.37, 0.05), onFace(0.06, 0.4, 0.05)], spindle(0.05, 0.6), 22, 10), hair, { line: false })

  await breathe()

  // Eyes: dark and glossy, warmer at the bottom, with two lights in them.
  const eyeInk = keep(new MeshBasicMaterial({ vertexColors: true }))
  const shine = keep(new MeshBasicMaterial({ color: '#FFFFFF' }))
  const eyes = [-1, 1].map((side) => {
    const eye = new Group()
    eye.position.set(...onFace(side * EYE_X, EYE_Y, -0.02))
    eye.rotation.y = side * 0.33
    const top = new Color('#1C0A0E')
    const bottom = new Color('#7A3A22')
    const iris = ball(0.128, 0.17, 0.06, 28)
    paint(iris, (p, _n, out) => { out.copy(top).lerp(bottom, Math.min(1, Math.max(0, (-p.y - 0.02) / 0.15)) ** 1.4) })
    add(eye, iris, eyeInk, { line: false })
    // Both lights fall from the same side, whichever way the eye is turned.
    add(eye, ball(0.048, 0.058, 0.02, 16), shine, { line: false, at: [-0.034, 0.066, 0.043] })
    add(eye, ball(0.02, 0.022, 0.012, 10), shine, { line: false, at: [0.04, -0.055, 0.046] })
    head.add(eye)
    return eye
  })
  const lash = keep(new MeshBasicMaterial({ color: '#2A0F14' }))
  const happyEyes = new Group()
  for (const side of [-1, 1]) {
    const x = side * EYE_X
    add(happyEyes, sweep([onFace(x - 0.12, EYE_Y - 0.04, 0.015), onFace(x - 0.07, EYE_Y + 0.03, 0.02), onFace(x, EYE_Y + 0.06, 0.02), onFace(x + 0.07, EYE_Y + 0.03, 0.02), onFace(x + 0.12, EYE_Y - 0.04, 0.015)], spindle(0.03, 0.3), 24, 8), lash, { line: false })
  }
  head.add(happyEyes)

  const brows = [-1, 1].map((side) => {
    const brow = new Group()
    brow.position.set(...onFace(side * 0.31, BROW_Y, 0.012))
    brow.rotation.y = side * 0.4
    add(brow, sweep([[-0.095, -0.018, -0.008], [0, 0.018, 0.012], [0.095, -0.018, -0.008]], spindle(0.032, 0.35), 16, 8), hair, { line: false })
    head.add(brow)
    return brow
  })

  add(head, ball(0.088, 0.072, 0.08, 20), nose, { line: false, at: onFace(0, -0.12, 0.02) })

  await breathe()

  // Moustache: two plump commas that curl up at the ends.
  for (const side of [-1, 1]) {
    const curl: Point[] = [[0.0, -0.222], [0.08, -0.248], [0.165, -0.252], [0.235, -0.222], [0.262, -0.176]].map(([x, y]) => onFace(side * x, y, 0.03))
    add(head, sweep(curl, (t) => 0.058 * Math.min(1, 0.55 + t * 2) * (1 - t) ** 0.55 + 0.006, 26, 12), hair, { line: false })
  }

  // Mouth
  const mouth = new Group()
  mouth.position.set(0, -0.3, 0)
  const smile = new Shape().moveTo(-0.115, 0).quadraticCurveTo(0, -0.028, 0.115, 0).bezierCurveTo(0.1, -0.13, -0.1, -0.13, -0.115, 0)
  const lick = new Shape().moveTo(-0.06, -0.075).bezierCurveTo(-0.035, -0.04, 0.035, -0.04, 0.06, -0.075).bezierCurveTo(0.03, -0.103, -0.03, -0.103, -0.06, -0.075)
  const project = (shape: Shape, out: number) => {
    const g = new ShapeGeometry(shape, 14)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setZ(i, faceZ(p.getX(i), p.getY(i) - 0.315) + out)
    return g
  }
  add(mouth, project(smile, 0.02), keep(new MeshBasicMaterial({ color: '#6B1423' })), { line: false })
  add(mouth, project(lick, 0.026), keep(new MeshBasicMaterial({ color: '#E8736C' })), { line: false })
  head.add(mouth)

  await breathe()

  // Toque: a band and a puff with soft pleats, leaning a little.
  const hat = new Group()
  hat.position.set(0, 0.36, -0.03)
  hat.rotation.set(-0.1, 0, -0.07)
  head.add(hat)
  add(hat, lathe([[0, 0.05], [0.6, 0.04], [0.7, 0], [0.735, 0.03], [0.73, 0.17], [0.715, 0.29], [0.6, 0.33], [0, 0.34]], 56).scale(1, 1, 0.97), white)
  add(hat, lathe([[0.7, 0.075], [0.745, 0.09], [0.75, 0.13], [0.744, 0.17], [0.7, 0.185]], 56).scale(1, 1, 0.97), burgundy, { line: false })
  await breathe()
  const crease = (x: number, y: number, z: number) => (1 - Math.abs(Math.cos(Math.atan2(z, x) * 4.5 + 0.5 * y))) ** 2.2
  const creases: number[] = []
  const puff = deform(new SphereGeometry(1, 126, 40), (p) => {
    const a = Math.atan2(p.z, p.x)
    const h = p.y
    const flatten = Math.sqrt(Math.max(0, 1 - h * h))
    // Gathered into the band below, full above.
    const low = Math.min(1, Math.max(0, (h + 1) / 1.2))
    const r = flatten * (0.8 + 0.08 * low) + (1 - low) * 0.16
    // Plump folds with creases between them, running out towards the top.
    const pleat = 1 - 0.13 * (1 - Math.abs(Math.cos(a * 4.5 + 0.5 * h))) ** 1.6 * Math.min(1, flatten * 1.4) * Math.min(1, 1.15 - Math.max(0, h) * 0.75)
    creases.push(crease(p.x, h, p.z) * Math.min(1, flatten * 1.4) * (1 - Math.max(0, h)))
    p.set(Math.cos(a) * r * pleat, h * (h > 0 ? 0.5 : 0.4), Math.sin(a) * r * pleat * 0.94)
    p.x += 0.1 * Math.max(0, h) ** 2
    p.y += 0.04 * Math.cos(a * 3 + 1) * Math.max(0, h) * flatten
  })
  await breathe()
  const fold = new Color('#E3B9B4')
  let point = 0
  paint(puff, (_p, _n, out) => { out.lerp(fold, 0.6 * creases[point++]) })
  add(hat, puff, white, { at: [0, 0.66, 0] })

  await breathe()

  // Arms
  const arms = ([-1, 1] as const).map((side): Arm => {
    const upper = new Group()
    const fore = new Group()
    const hand = new Group()
    add(upper, new CapsuleGeometry(0.15, UPPER, 8, 20).translate(0, UPPER / 2, 0), white)
    add(fore, new CapsuleGeometry(0.145, FORE - 0.06, 8, 20).translate(0, FORE / 2 - 0.03, 0), white)
    // The cuff belongs to the hand, so it stays whole on the counter too.
    add(hand, lathe([[0, -0.1], [0.13, -0.1], [0.168, -0.075], [0.172, -0.02], [0.155, 0.01], [0, 0.015]], 28), handWhite)
    add(hand, new TorusGeometry(0.162, 0.016, 8, 28).rotateX(Math.PI / 2), handBurgundy, { line: false, at: [0, -0.012, 0] })
    add(hand, ball(0.152, 0.165, 0.125, 24), handSkin, { at: [0, 0.13, 0] })
    add(hand, new CapsuleGeometry(0.056, 0.09, 6, 14).rotateZ(side * 0.85).translate(side * -0.135, 0.13, 0.03), handSkin)
    body.add(upper, fore, hand)
    return { side, upper, fore, hand }
  }) as [Arm, Arm]

  await breathe()

  // A small pizza, his favourite argument.
  const pizza = new Group()
  const crust = vinyl('#E09A45', { rough: 0.7, rim: 0.4, hand: true })
  const cheese = vinyl('#FFCF5C', { rough: 0.5, rim: 0.2, hand: true })
  const pepperoni = vinyl('#CB3522', { rough: 0.5, rim: 0.3, hand: true })
  const basil = vinyl('#4F8A3A', { rough: 0.6, rim: 0.3, hand: true })
  add(pizza, new CylinderGeometry(0.32, 0.29, 0.05, 40), crust)
  add(pizza, new TorusGeometry(0.305, 0.05, 12, 44).rotateX(Math.PI / 2), crust, { at: [0, 0.03, 0] })
  add(pizza, new CylinderGeometry(0.28, 0.28, 0.03, 40), cheese, { line: false, at: [0, 0.035, 0] })
  for (const [x, z] of [[0.02, -0.01], [0.17, 0.08], [-0.15, 0.09], [0.11, -0.16], [-0.13, -0.12], [0.0, 0.19]]) {
    add(pizza, new CylinderGeometry(0.066, 0.07, 0.026, 18), pepperoni, { line: false, at: [x, 0.056, z] })
  }
  for (const [x, z, a] of [[0.1, 0.0, 0.5], [-0.07, 0.13, 2], [-0.03, -0.17, 1], [0.21, -0.07, 2.6]]) {
    add(pizza, ball(0.045, 0.012, 0.024, 10).rotateY(a), basil, { line: false, at: [x, 0.06, z] })
  }
  body.add(pizza)

  await join()

  // Soft shade where parts meet, worked out once in his resting pose.
  const shade = new Color('#B9808A')
  const blockers: { of: Object3D; c: Vector3; r: number; strength: number }[] = [
    { of: head, c: new Vector3(0, HEAD_Y, 0), r: 0.72, strength: 1.15 },
    { of: hat, c: new Vector3(0, HEAD_Y + 0.62, 0), r: 0.7, strength: 0.75 },
    { of: body, c: new Vector3(0, 0.72, 0), r: 0.5, strength: 0.75 },
  ]
  root.updateMatrixWorld(true)
  const inside = (mesh: Object3D, group: Object3D) => {
    for (let o: Object3D | null = mesh; o; o = o.parent) {
      if (o === group) return true
      // The torso is a direct child of the body, along with the head.
      if (o === head || o === hat) return false
    }
    return false
  }
  const meshes: Object3D[] = []
  root.traverse((o) => { meshes.push(o) })
  for (const o of meshes) {
    await breathe()
    if (!(o instanceof Mesh) || !(o.material instanceof MeshStandardMaterial) || inside(o, arms[0].hand) || inside(o, arms[1].hand) || inside(o, pizza)) continue
    if (![head, hat, body, root, arms[0].upper, arms[0].fore, arms[1].upper, arms[1].fore].includes(o.parent as Group)) continue
    const world = new Vector3()
    const normal = new Vector3()
    const to = new Vector3()
    paint(o.geometry, (p, n, out) => {
      world.copy(p).applyMatrix4(o.matrixWorld)
      normal.copy(n).transformDirection(o.matrixWorld)
      let dark = 0
      for (const b of blockers) {
        if (inside(o, b.of)) continue
        const d = to.copy(b.c).sub(world).length()
        dark += b.strength * Math.max(0, normal.dot(to) / d + 0.25) * Math.min(1, (b.r / d) ** 2) * 0.8
      }
      out.lerp(out.clone().multiply(shade), Math.min(0.9, dark))
    })
  }

  // Shadow on the ground
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const glow = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
  glow.addColorStop(0, 'rgba(20,2,8,0.62)')
  glow.addColorStop(0.55, 'rgba(20,2,8,0.3)')
  glow.addColorStop(1, 'rgba(20,2,8,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 64, 64)
  const soft = new CanvasTexture(canvas)
  const shadowGeometry = new PlaneGeometry(1.9, 0.95).rotateX(-Math.PI / 2)
  geometries.add(shadowGeometry)
  const shadow = new Mesh(shadowGeometry, keep(new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false })))
  shadow.position.set(0, 0.005, 0.05)
  shadow.renderOrder = -1
  root.add(shadow)

  return {
    root, body, head, hat, eyes, happyEyes, brows, mouth, arms, pizza, shadow,
    setCounter(plane) {
      for (const m of behindCounter) {
        const had = m.clippingPlanes?.length ?? 0
        m.clippingPlanes = plane ? [plane] : []
        if (had !== m.clippingPlanes.length) m.needsUpdate = true
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      soft.dispose()
    },
  }
}

const UP = new Vector3(0, 1, 0)
const [reach, bend, elbow, dir] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
const turn = new Quaternion()

/** Puts the wrist where it should be and lets the elbow follow, outwards and down. */
export function reachFor(arm: Arm, wrist: Vector3) {
  const shoulder = dir.set(arm.side * SHOULDER[0], SHOULDER[1], SHOULDER[2])
  reach.copy(wrist).sub(shoulder)
  const length = Math.min(reach.length(), UPPER + FORE - 0.005)
  reach.normalize()
  const along = (UPPER ** 2 - FORE ** 2 + length ** 2) / (2 * length)
  const out = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2))
  bend.set(arm.side * 0.8, -0.55, -0.35)
  bend.addScaledVector(reach, -bend.dot(reach)).normalize()
  elbow.copy(shoulder).addScaledVector(reach, along).addScaledVector(bend, out)

  arm.upper.position.copy(shoulder)
  arm.hand.position.copy(shoulder).addScaledVector(reach, length)
  arm.upper.quaternion.setFromUnitVectors(UP, bend.copy(elbow).sub(shoulder).normalize())
  arm.fore.position.copy(elbow)
  arm.fore.quaternion.setFromUnitVectors(UP, bend.copy(arm.hand.position).sub(elbow).normalize())
  return turn.copy(arm.fore.quaternion)
}

