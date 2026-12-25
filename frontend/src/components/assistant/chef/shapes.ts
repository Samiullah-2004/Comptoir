import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, LatheGeometry, SphereGeometry, Vector2, Vector3 } from 'three'

export type Point = [x: number, y: number, z: number]

/** Every size is baked into the geometry, never into a mesh's scale, so the ink line is equally thick everywhere. */
export function ball(rx: number, ry = rx, rz = rx, detail = 28) {
  return new SphereGeometry(1, detail, Math.round(detail * 0.72)).scale(rx, ry, rz)
}

/** A smooth solid of revolution through [radius, height] points. */
export function lathe(points: [number, number][], detail = 44) {
  const curve = new CatmullRomCurve3(points.map(([r, y]) => new Vector3(r, y, 0)), false, 'catmullrom', 0.5)
  const profile = curve.getPoints(points.length * 6).map((p) => new Vector2(Math.max(0, p.x), p.y))
  // Turned half a circle, so the seam is at the back.
  return new LatheGeometry(profile, detail, Math.PI)
}

/** A tube that can swell and taper: moustache, eyebrows, curls, knots. */
export function sweep(points: Point[], radius: (t: number) => number, detail = 20, around = 10) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
  const frames = curve.computeFrenetFrames(detail, false)
  const position: number[] = []
  const index: number[] = []
  const at = new Vector3()
  for (let i = 0; i <= detail; i++) {
    const t = i / detail
    curve.getPointAt(t, at)
    const r = radius(t)
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2
      const p = at.clone().addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r)
      position.push(p.x, p.y, p.z)
      if (i < detail) {
        const n = (j + 1) % around
        const [a0, a1, b0, b1] = [i * around + j, i * around + n, (i + 1) * around + j, (i + 1) * around + n]
        index.push(a0, a1, b0, a1, b1, b0)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** Thickest in the middle, round at both ends. */
export const spindle = (thick: number, power = 0.5) => (t: number) => thick * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** power + 0.001

/** Moves every point, then works out the shading again. */
export function deform<G extends BufferGeometry>(geometry: G, move: (p: Vector3) => void) {
  const position = geometry.getAttribute('position')
  const p = new Vector3()
  for (let i = 0; i < position.count; i++) {
    move(p.fromBufferAttribute(position, i))
    position.setXYZ(i, p.x, p.y, p.z)
  }
  geometry.computeVertexNormals()
  weld(geometry)
  return geometry
}

/** Points that share a place share a normal, or the seam of a sphere shows as a crease. */
function weld(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const groups = new Map<number, { sum: Vector3; at: number[] }>()
  for (let i = 0; i < position.count; i++) {
    // The place as one number, exact to half a thousandth.
    const key = (Math.round(position.getX(i) * 2000) + 8192) * 2 ** 28 + (Math.round(position.getY(i) * 2000) + 8192) * 2 ** 14 + Math.round(position.getZ(i) * 2000) + 8192
    const group = groups.get(key) ?? { sum: new Vector3(), at: [] }
    group.sum.add(new Vector3().fromBufferAttribute(normal, i))
    group.at.push(i)
    groups.set(key, group)
  }
  for (const { sum, at } of groups.values()) {
    sum.normalize()
    at.forEach((i) => normal.setXYZ(i, sum.x, sum.y, sum.z))
  }
}

/** Paints each point. The colour multiplies the material's own. */
export function paint(geometry: BufferGeometry, colour: (p: Vector3, n: Vector3, out: Color) => void) {
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const old = geometry.getAttribute('color')
  const values = new Float32Array(position.count * 3)
  const [p, n, c] = [new Vector3(), new Vector3(), new Color()]
  for (let i = 0; i < position.count; i++) {
    if (old) c.fromBufferAttribute(old as BufferAttribute, i)
    else c.setRGB(1, 1, 1)
    colour(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i), c)
    c.toArray(values, i * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(values, 3))
  return geometry
}
