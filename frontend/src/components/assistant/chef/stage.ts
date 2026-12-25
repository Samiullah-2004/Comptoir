import { DirectionalLight, HemisphereLight, NeutralToneMapping, PerspectiveCamera, Plane, Quaternion, Scene, Vector3, WebGLRenderer } from 'three'
import { CAMERA, COUNTER_Y, FOV, VIEW } from './framing'
import { BROW_Y, buildChef, EYE_X, EYE_Y, reachFor } from './model'
import { CHEER, CHEER_BOTH, LEANING, STANDING, TALK, TOSS, WAVE, type Pose, type PoseKey } from './poses'

export type Place = 'corner' | 'counter'
export type Act = 'wave' | 'hop' | 'cheer' | 'talk'

/** Seconds. */
const LENGTH: Record<Act, number> = { wave: 1.9, hop: 0.62, cheer: 1.5, talk: 1.3 }
const LEAP = 0.62
const LEAP_HEIGHT = 0.92
const TOSS_TIME = 1.25
const FRAME = 1 / 30
/** With nobody around he settles into the still picture, and drawing stops. */
const REST_AFTER = 22
const WAVE_EVERY = 14
/** Milliseconds between screen updates. Past this the page is no longer smooth. */
const STRUGGLING = 45
/** How many updates in a row make up one verdict, and how many bad verdicts are enough. */
const SAMPLE = 45
const STRIKES = 3

const KEYS = Object.keys(STANDING) as PoseKey[]
/** The arms swing a little past their mark. The face does not. */
const stiffness = (key: PoseKey) => (/^[rl][xyz]$/.test(key) ? 190 : key === 'smile' ? 900 : 120)
const damping = (key: PoseKey) => (/^[rl][xyz]$/.test(key) ? 18 : key === 'smile' ? 60 : 17)

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => t * t * (3 - 2 * t)

export interface ChefStage {
  /** Moves behind the counter, or back out. */
  goTo: (place: Place) => void
  play: (act: Act) => void
  think: (on: boolean) => void
  /** Out of sight behind the counter, when there is no room for him. */
  duck: (on: boolean) => void
  /** Where to look: -1 to 1 from left to right, and from top to bottom. */
  look: (x: number, y: number) => void
  /** Someone is here. Starts drawing again if it had stopped. */
  wake: () => void
  /** Stand still for a moment, so that a phone can spend everything on scrolling. */
  hold: () => void
  setActive: (on: boolean) => void
  resize: (width: number, height: number) => void
  dispose: () => void
}

interface Options {
  place: Place
  onFirstFrame: () => void
  /** The graphics context is gone, or drawing takes too long here. */
  onGiveUp: () => void
}

export async function createStage(canvas: HTMLCanvasElement, { place: firstPlace, onFirstFrame, onGiveUp }: Options): Promise<ChefStage> {
  const chef = await buildChef()
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true, powerPreference: 'low-power' })
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.localClippingEnabled = true
  renderer.setClearColor(0, 0)

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, VIEW.width / VIEW.height, 8, 24)
  camera.position.set(0, CAMERA.y, CAMERA.z)
  camera.lookAt(0, CAMERA.lookAt, 0)
  const sky = new HemisphereLight('#FFFBF5', '#D49A90', 2.15)
  const key = new DirectionalLight('#FFF8EE', 2.5)
  key.position.set(-3.2, 5.5, 6)
  const fill = new DirectionalLight('#FFC9B0', 0.5)
  fill.position.set(5, 1.5, 4)
  scene.add(sky, key, fill)

  scene.add(chef.root)

  // Tilted so that it runs through the camera: the cut is a straight line on the panel's edge.
  const counter = new Plane().setFromCoplanarPoints(
    new Vector3(-1, COUNTER_Y, 0), new Vector3(0, CAMERA.y, CAMERA.z), new Vector3(1, COUNTER_Y, 0),
  )
  if (counter.normal.y < 0) counter.negate()

  let place = firstPlace
  let behind = place === 'counter'
  chef.setCounter(behind ? counter : null)

  const pose: Pose = { ...(place === 'corner' ? STANDING : LEANING) }
  const speed = Object.fromEntries(KEYS.map((k) => [k, 0])) as unknown as Pose

  let time = 0
  let act: { name: Act; at: number } | null = null
  let leapAt = -10
  let landAt = -10
  let thinking = false
  let tossAt = 0
  let ducking = false
  let duckBy = 0
  let gaze = { x: 0, y: 0 }
  const seen = { x: 0, y: 0 }
  let glanceAt = 4
  let blinkAt = 2.4
  let lastSeen = 0
  let lastWave = 0
  let life = 0

  let active = false
  let frame = 0
  let previous = 0
  let first = true
  let slow = 0
  let holdUntil = 0
  let lastTick = 0
  let gaps: number[] = []
  let strikes = 0
  let gone = false
  // Drawing before the graphics card has its programs would freeze the page while it makes them.
  let compiled = false
  renderer.compileAsync(scene, camera).then(() => {
    if (gone) return
    compiled = true
    run()
  }).catch(() => giveUp())

  const wrist = new Vector3()
  const offset = new Vector3()
  const hanging = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI - 0.22)
  const flat = new Quaternion()

  const busy = () => act !== null || thinking || time - leapAt < LEAP + 0.4

  function target(): Pose {
    // Until he passes the counter his hands stay as they were, or they would reach through it.
    const base = { ...(behind ? LEANING : STANDING) }
    const alive = life
    // Looking around: at the pointer, or at nothing in particular.
    base.yaw += seen.x * 0.5 * alive
    base.pitch += seen.y * 0.28 * alive
    base.twist += seen.x * 0.12 * alive
    base.roll += seen.x * -0.05 * alive
    // Breathing
    const breath = Math.sin(time * 2.1) * alive
    base.ry += breath * 0.012
    base.ly += breath * 0.014
    base.roll += Math.sin(time * 0.9) * 0.018 * alive

    if (thinking && place === 'counter') {
      Object.assign(base, TOSS)
      const t = ((time - tossAt) % TOSS_TIME) / TOSS_TIME
      base.ly += t < 0.16 ? -0.16 * ease(t / 0.16) : t < 0.3 ? mix(-0.16, 0.16, ease((t - 0.16) / 0.14)) : t > 0.9 ? -0.1 * ease((t - 0.9) / 0.1) : 0.02
      base.pitch = -0.05 - 0.26 * flight(t)
    }
    if (act) {
      const t = time - act.at
      const out = LENGTH[act.name] - t
      if (act.name === 'wave' && out > 0.25) {
        Object.assign(base, WAVE)
        base.rx += Math.sin(t * 13) * 0.13
        base.ry += Math.cos(t * 13) * 0.04
        base.yaw += seen.x * 0.3
      } else if (act.name === 'cheer' && out > 0.25) {
        Object.assign(base, place === 'counter' && !thinking ? CHEER_BOTH : CHEER)
        const swing = Math.sin(t * 15) * 0.07
        base.ry += swing
        if (place === 'counter') base.ly -= swing
        base.roll = Math.sin(t * 7.5) * 0.12
      } else if (act.name === 'hop') {
        Object.assign(base, { brow: 1, mouth: 1.5, rx: -0.9, ry: 0.92 })
      } else if (act.name === 'talk') {
        Object.assign(base, TALK)
        base.mouth = 0.9 + 0.55 * Math.abs(Math.sin(t * 11))
        base.pitch += Math.sin(t * 7) * 0.05
      }
    }
    return base
  }

  /** 0 on his hand, 1 at the top. */
  function flight(t: number) {
    const u = clamp((t - 0.26) / 0.66, 0, 1)
    return 4 * u * (1 - u)
  }

  /** Height of a jump and how squashed he is, from the time since it began. */
  function hopCurve(t: number, length: number, height: number) {
    const crouch = length * 0.2
    if (t < 0 || t > length + 0.35) return { y: 0, squash: 0 }
    if (t < crouch) return { y: 0, squash: -0.11 * Math.sin((t / crouch) * Math.PI * 0.5) }
    if (t < length) {
      const u = (t - crouch) / (length - crouch)
      return { y: height * 4 * u * (1 - u), squash: mix(-0.11, 0.05, Math.min(1, u * 5)) }
    }
    const after = t - length
    return { y: 0, squash: -0.085 * Math.exp(-after * 10) * Math.cos(after * 22) }
  }

  function step(dt: number) {
    time += dt
    if (act && time - act.at > LENGTH[act.name]) act = null

    const awake = busy() || time - lastSeen < REST_AFTER
    life += (Number(awake) - life) * Math.min(1, dt * 2.2)
    if (!awake && life < 0.004) life = 0

    if (time > glanceAt) {
      glanceAt = time + 2.2 + Math.random() * 3
      // On a phone there is no pointer to follow, so he takes a look around himself.
      if (time - lookedAt > 3) gaze = Math.random() < 0.45 ? { x: 0, y: 0 } : { x: Math.random() * 1.6 - 1, y: Math.random() * 0.9 - 0.4 }
    }
    if (awake && !busy() && place === 'corner' && time - lastWave > WAVE_EVERY) start('wave')
    const follow = Math.min(1, dt * 7)
    seen.x += (gaze.x - seen.x) * follow
    seen.y += (gaze.y - seen.y) * follow

    const goal = target()
    // Small steps keep the springs steady when a slow device skips frames.
    const parts = Math.ceil(dt / 0.009)
    const h = dt / parts
    for (const k of KEYS) {
      const [s, d] = [stiffness(k), damping(k)]
      for (let i = 0; i < parts; i++) {
        speed[k] += ((goal[k] - pose[k]) * s - speed[k] * d) * h
        pose[k] += speed[k] * h
      }
    }
    duckBy += (Number(ducking) - duckBy) * Math.min(1, dt * 11)
  }

  function start(name: Act) {
    act = { name, at: time }
    if (name === 'wave') lastWave = time
  }

  function draw() {
    const { root, body, head, hat, eyes, happyEyes, brows, mouth, arms, pizza, shadow } = chef

    // Into the air: a hop, a happy bounce, or the leap over the counter.
    const leap = hopCurve(time - leapAt, LEAP, LEAP_HEIGHT)
    let { y, squash } = leap
    if (act?.name === 'hop') ({ y, squash } = hopCurve(time - act.at, LENGTH.hop * 0.72, 0.34))
    if (act?.name === 'cheer') {
      const t = (time - act.at) / 0.42
      if (t < 3) {
        const u = t % 1
        y = (place === 'corner' ? 0.26 : 0.16) * 4 * u * (1 - u)
        squash = u < 0.14 || u > 0.88 ? -0.05 : 0.02
      }
    }
    // At the top of the leap his shoes are above the counter: there he passes it, either way.
    if (behind !== (place === 'counter') && time - leapAt > LEAP * 0.6) setBehind(!behind)

    const breath = Math.sin(time * 2.1) * life
    root.position.y = y - duckBy * 3
    root.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5)
    body.scale.set(1 + breath * 0.006, 1 + breath * 0.009, 1 + breath * 0.012)
    body.rotation.set(0, pose.twist, pose.lean)
    head.rotation.set(pose.pitch, pose.yaw, pose.roll, 'YXZ')
    head.position.z = Math.max(0, pose.pitch) * 0.12
    // The hat is soft: it lags behind the head.
    hat.rotation.set(-0.1 - speed.pitch * 0.02 + squash * 0.3, 0, -0.07 - clamp(speed.yaw * 0.025 + speed.roll * 0.05, -0.12, 0.12))
    hat.scale.set(1 - squash * 0.35, 1 + squash * 0.9, 1 - squash * 0.35)

    const blink = clamp(Math.abs(time - blinkAt) / 0.075, 0.07, 1)
    if (time > blinkAt + 0.1) blinkAt = time + (Math.random() < 0.18 ? 0.2 : 2 + Math.random() * 3.4)
    const smiling = pose.smile > 0.5
    happyEyes.visible = smiling
    eyes.forEach((eye, i) => {
      eye.visible = !smiling
      eye.scale.y = life > 0 ? blink : 1
      eye.position.x = (i ? EYE_X : -EYE_X) + seen.x * 0.03 * life
      eye.position.y = EYE_Y - seen.y * 0.022 * life
    })
    brows.forEach((brow, i) => {
      brow.position.y = BROW_Y + pose.brow * 0.035 + (i ? pose.browTilt * 0.25 : 0)
      brow.rotation.z = (i ? 1 : -1) * -0.14 + (i ? pose.browTilt : 0)
    })
    mouth.scale.set(0.9 + Math.min(1, pose.mouth) * 0.1, clamp(pose.mouth, 0.2, 1.8), 1)

    arms.forEach((arm, i) => {
      if (i === 0) wrist.set(pose.rx, pose.ry, pose.rz)
      else wrist.set(pose.lx, pose.ly, pose.lz)
      keepClear(wrist)
      const along = reachFor(arm, wrist)
      const drape = clamp(i === 0 ? pose.rDrape : pose.lDrape, 0, 1)
      arm.hand.quaternion.copy(along).slerp(hanging, drape)
    })

    const size = clamp(pose.pizza, 0, 1.05)
    pizza.visible = size > 0.03
    if (pizza.visible) {
      const left = arms[1]
      offset.set(0, 0.15, 0).applyQuaternion(left.fore.quaternion)
      pizza.position.copy(left.hand.position).add(offset)
      pizza.position.y += 0.15
      pizza.scale.setScalar(size)
      let spin = -0.4
      let tip = 0.72
      if (thinking) {
        const t = ((time - tossAt) % TOSS_TIME) / TOSS_TIME
        const up = flight(t)
        pizza.position.y += up * 1.02
        // Out to the side on its way, clear of the hat.
        pizza.position.x += Math.sin(Math.min(1, up * 1.5) * Math.PI * 0.5) * 0.36
        spin += ease(clamp((t - 0.24) / 0.7, 0, 1)) * Math.PI * 4
        tip += up * 0.35
      }
      flat.setFromAxisAngle(offset.set(1, 0, 0), tip)
      pizza.quaternion.copy(flat).multiply(turnY.setFromAxisAngle(offset.set(0, 1, 0), spin))
    }

    shadow.scale.setScalar(clamp(1 - y * 0.45, 0.4, 1))
    shadow.position.y = 0.005 - root.position.y
    shadow.visible = !behind
    renderer.render(scene, camera)
  }
  const turnY = new Quaternion()

  /** However an arm swings from one pose to the next, the hand goes around the head and the belly. */
  function keepClear(p: Vector3) {
    for (const [cy, rx, ry, rz] of [[1.8, 0.98, 0.84, 0.9], [0.75, 0.66, 0.62, 0.66]]) {
      const d = Math.hypot(p.x / rx, (p.y - cy) / ry, p.z / rz)
      if (d < 1 && d > 0) p.set(p.x / d, cy + (p.y - cy) / d, p.z / d)
    }
  }

  function setBehind(on: boolean) {
    behind = on
    chef.setCounter(on ? counter : null)
  }

  let lookedAt = -10

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    // Drawing can be slow in the graphics process, where the clock below does not see it. The page does.
    if (lastTick) gaps.push(now - lastTick)
    lastTick = now
    if (gaps.length === SAMPLE) {
      const typical = gaps.sort((a, b) => a - b)[SAMPLE >> 1]
      gaps = []
      strikes = typical > STRUGGLING ? strikes + 1 : 0
      if (strikes === STRIKES) return giveUp()
    }
    if (now < holdUntil) return
    const since = (now - previous) / 1000
    if (since < FRAME - 0.004) return
    previous = now
    const began = performance.now()
    step(Math.min(since, 0.2))
    draw()
    if (first) {
      first = false
      onFirstFrame()
      return
    }
    // A picture this small should take a millisecond or two. If it keeps the page busy, stop.
    slow = performance.now() - began > 24 ? slow + 1 : Math.max(0, slow - 0.2)
    if (slow > 12) giveUp()
    else if (life === 0 && !busy()) stop()
  }

  function run() {
    if (frame || !active || gone || !compiled) return
    previous = performance.now() - FRAME * 1000
    lastTick = 0
    gaps = []
    frame = requestAnimationFrame(tick)
  }
  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
  }
  function giveUp() {
    if (gone) return
    gone = true
    stop()
    onGiveUp()
  }
  const onVisibility = () => { if (document.hidden) stop(); else run() }
  const onLost = (e: Event) => { e.preventDefault(); giveUp() }
  document.addEventListener('visibilitychange', onVisibility)
  canvas.addEventListener('webglcontextlost', onLost)

  function wake() {
    lastSeen = time
    if (!document.hidden) run()
  }

  return {
    goTo(next) {
      if (next === place) return
      place = next
      if (act?.name === 'wave') act = null
      lastWave = time
      leapAt = time
      landAt = time + LEAP
      wake()
    },
    play(name) {
      if (time < landAt && name !== 'cheer') return
      if (act?.name === name && time - act.at < LENGTH[name] * 0.7) return
      start(name)
      wake()
    },
    think(on) {
      if (on && !thinking) tossAt = time
      thinking = on
      wake()
    },
    duck(on) {
      ducking = on
      wake()
    },
    look(x, y) {
      gaze = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) }
      lookedAt = time
    },
    wake,
    hold() { holdUntil = performance.now() + 140 },
    setActive(on) {
      active = on
      if (on) wake()
      else stop()
    },
    resize(width, height) {
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
      renderer.setSize(width, height, false)
      if (compiled) draw()
    },
    dispose() {
      gone = true
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onLost)
      chef.dispose()
      renderer.dispose()
    },
  }
}
