/**
 * A strap with a card on the end, as a handful of points joined by springs.
 * Made for this one job: it starts at once, takes a fraction of a millisecond
 * a frame, and drops the same way on every device. Units are the 3D scene's.
 */
const GRAVITY = 30
const LINKS = 7
const SUBSTEP = 1 / 900
/** Longest step that is played. A stalled frame pauses the fall, it never jumps. */
const MAX_FRAME = 1 / 30
/** From the hook to the card's weight. */
export const ARM = 2.2
const HOOK = LINKS
const TAIL = LINKS + 1
/** A strap gives a little, so the card bounces when it lands. */
const STRETCH = 0.00035
const LIGHT = 9

export interface Vec { x: number; y: number; z: number }

interface Point extends Vec { vx: number; vy: number; vz: number; w: number }

export interface SimOptions {
  /** Where the strap is fixed, above the top edge. */
  x: number
  y: number
  length: number
  /** How far to the side the card starts, so it swings in. 0 to 1. */
  swing?: number
  /** Start already hanging, for a card that is not making an entrance. */
  still?: boolean
}

export class LanyardSim {
  points: Point[] = []
  yaw = 0
  landed = false
  private yawSpeed = 0
  private link: number
  private length: number
  private target: Vec | null = null
  private pull = 0
  private left = false

  constructor({ x, y, length, swing = 1, still = false }: SimOptions) {
    this.length = length
    this.link = length / LINKS
    const add = (px: number, py: number, w: number) => this.points.push({ x: px, y: py, z: 0, vx: 0, vy: 0, vz: 0, w })
    for (let i = 0; i <= LINKS; i++) {
      const t = i / LINKS
      if (still) add(x, y - length * t, i === 0 ? 0 : LIGHT)
      else add(x + swing * 2 * t, y + Math.sin(t * Math.PI) * 0.4 + t * (2.5 - 0.7 * swing), i === 0 ? 0 : LIGHT)
    }
    const hook = this.points[HOOK]
    if (still) add(x, hook.y - ARM, 1)
    else {
      // Dropped in from above, leaning, with its back to us.
      const lean = 0.75 * swing + 0.05
      add(hook.x + ARM * Math.sin(lean), hook.y - ARM * Math.cos(lean), 1)
      this.yaw = -Math.PI * 1.15
      this.yawSpeed = 2
    }
  }

  get hook(): Vec { return this.points[HOOK] }
  get tail(): Vec { return this.points[TAIL] }

  /** Move the point it hangs from, when the screen changes size. */
  anchorAt(x: number) {
    if (!this.left) this.points[0].x = x
  }

  step(seconds: number) {
    const time = Math.min(MAX_FRAME, seconds)
    if (!(time > 0)) return
    const n = Math.max(1, Math.round(time / SUBSTEP))
    for (let i = 0; i < n; i++) this.substep(time / n)
  }

  private substep(dt: number) {
    const { points } = this
    const [anchor] = points
    if (this.left) {
      this.pull += 70 * dt
      anchor.y += this.pull * dt
    }
    const before = points.map(({ x, y, z }) => ({ x, y, z }))
    points.forEach((p, i) => {
      if (p.w === 0) return
      const drag = Math.exp(-(i === TAIL ? 1.2 : 3) * dt)
      p.vx *= drag
      p.vy = p.vy * drag - GRAVITY * dt
      p.vz *= drag
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
    })
    const tail = points[TAIL]
    if (this.target) {
      const ease = 1 - Math.exp(-28 * dt)
      tail.x = before[TAIL].x + (this.target.x - before[TAIL].x) * ease
      tail.y = before[TAIL].y + (this.target.y - before[TAIL].y) * ease
      tail.z = before[TAIL].z + (this.target.z - before[TAIL].z) * ease
    }
    for (let i = 0; i < LINKS; i++) this.join(points[i], points[i + 1], this.link, STRETCH / (dt * dt), true)
    this.join(points[HOOK], tail, ARM, 0, false)
    points.forEach((p, i) => {
      if (p.w === 0) return
      p.vx = (p.x - before[i].x) / dt
      p.vy = (p.y - before[i].y) / dt
      p.vz = (p.z - before[i].z) / dt
    })

    // The card turns on its hook like a weight on a twisted strap.
    this.yawSpeed += (-11 * this.yaw - 3 * this.yawSpeed - tail.vx * 0.5) * dt
    this.yaw += this.yawSpeed * dt

    if (!this.landed && points[HOOK].y < anchor.y - this.length * 0.93) this.landed = true
  }

  private join(a: Point, b: Point, rest: number, give: number, slack: boolean) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dz = b.z - a.z
    const d = Math.hypot(dx, dy, dz) || 1e-6
    if (slack && d <= rest) return
    const wb = this.target && b === this.points[TAIL] ? 0 : b.w
    const total = a.w + wb
    if (total === 0) return
    const k = (d - rest) / ((total + give) * d)
    a.x += a.w * k * dx
    a.y += a.w * k * dy
    a.z += a.w * k * dz
    b.x -= wb * k * dx
    b.y -= wb * k * dy
    b.z -= wb * k * dz
  }

  /** Hold the card's weight at this point, as far as the strap allows. */
  hold(at: Vec) {
    const [anchor] = this.points
    const dx = at.x - anchor.x
    const dy = at.y - anchor.y
    const reach = this.length + ARM + 0.25
    const d = Math.hypot(dx, dy, at.z)
    const s = d > reach ? reach / d : 1
    this.target = { x: anchor.x + dx * s, y: anchor.y + dy * s, z: at.z * s }
  }

  release() {
    this.target = null
  }

  /** A breath of wind. */
  nudge(vx: number, spin = 0) {
    this.points[TAIL].vx += vx
    this.yawSpeed += spin
  }

  /** Whip the whole thing back up and out of sight. */
  leave() {
    this.left = true
  }
}

/** The card's own axes: across, up (towards the hook) and out of its face. */
export function cardAxes(sim: LanyardSim) {
  const { hook, tail, yaw } = sim
  const unit = (v: Vec): Vec => {
    const d = Math.hypot(v.x, v.y, v.z) || 1
    return { x: v.x / d, y: v.y / d, z: v.z / d }
  }
  const cross = (a: Vec, b: Vec): Vec => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })
  const up = unit({ x: hook.x - tail.x, y: hook.y - tail.y, z: hook.z - tail.z })
  const flat = unit({ x: -up.x * up.z, y: -up.y * up.z, z: 1 - up.z * up.z })
  const side = cross(up, flat)
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const out = { x: flat.x * c + side.x * s, y: flat.y * c + side.y * s, z: flat.z * c + side.z * s }
  return { across: cross(up, out), up, out }
}
