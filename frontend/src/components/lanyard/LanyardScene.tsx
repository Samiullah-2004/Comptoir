import { useEffect, useEffectEvent, useRef } from 'react'
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, DoubleSide, Group, Mesh, MeshMatcapMaterial,
  PerspectiveCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, SRGBColorSpace, Vector3, WebGLRenderer, type Texture,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import badgeUrl from './badge.glb'
import type { CardArt } from './cardArt'
import { cardAxes, type LanyardSim } from './sim'
import { viewHeight } from './view'

/** Slower than about 22 frames a second, for most of the first frames. */
const SLOW_FRAME = 0.045
const PACE_FRAMES = 24

const STRAP_STEPS = 44
const STRAP_HALF = 0.17
/** How much strap one repeat of the pattern covers. */
const STRAP_REPEAT = 1.4

function texture(canvas: HTMLCanvasElement) {
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Lit by hand: cheaper than a physical material, compiles in one go, and the print keeps its true colours. */
function paper(front: Texture, back: Texture) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { front: { value: front }, back: { value: back } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vNormal2; varying vec3 vView; varying float vFace;
      void main() {
        vUv = uv;
        vFace = normal.z;
        vNormal2 = normalize(normalMatrix * normal);
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-p.xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D front; uniform sampler2D back;
      varying vec2 vUv; varying vec3 vNormal2; varying vec3 vView; varying float vFace;
      void main() {
        vec3 n = normalize(vNormal2);
        vec2 f = vec2(vUv.x * 2.0, 1.0 - vUv.y / 0.756);
        vec2 b = vec2((vUv.x - 0.5) * 2.0, f.y);
        vec3 ink = vUv.x < 0.5 ? texture2D(front, f).rgb : texture2D(back, b).rgb;
        // Its edge is the colour of the card stock.
        ink = mix(vec3(0.86, 0.62, 0.3), ink, step(0.5, abs(vFace)));
        float key = max(0.0, dot(n, normalize(vec3(-0.35, 0.45, 0.85))));
        vec3 c = ink * (0.42 + 0.68 * key);
        // A lamp reflected in the lamination, sliding across as the card turns.
        float sweep = f.x * 0.55 - f.y * 0.3 + n.x * 2.4 + n.y * 1.5 - 0.1;
        float lamp = smoothstep(0.16, 0.0, abs(sweep)) + 0.55 * smoothstep(0.045, 0.0, abs(sweep - 0.27));
        c += vec3(1.0, 0.93, 0.82) * lamp * 0.2;
        c += vec3(1.0, 0.72, 0.4) * pow(1.0 - abs(dot(n, vView)), 3.0) * 0.35;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** Brass, painted once onto a ball. */
function brass() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(46, 38, 4, 64, 64, 66)
  g.addColorStop(0, '#FFF6DC')
  g.addColorStop(0.25, '#EFC25E')
  g.addColorStop(0.62, '#A56B22')
  g.addColorStop(0.86, '#4C250F')
  g.addColorStop(1, '#C98A3A')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new MeshMatcapMaterial({ matcap: texture(canvas), side: DoubleSide })
}

function strapPaint(map: Texture) {
  map.wrapS = map.wrapT = RepeatWrapping
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { map: { value: map } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; attribute float shade; varying float vShade;
      void main() { vUv = uv; vShade = shade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; varying vec2 vUv; varying float vShade;
      void main() {
        vec3 c = texture2D(map, vUv).rgb * vShade;
        c *= 0.86 + 0.14 * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** A soft shadow on the wall behind the card, so it hangs in a room and not on a page. */
function shadowPaint() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { strength: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float strength; varying vec2 vUv;
      void main() {
        vec2 d = abs(vUv - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.45, d.x) * smoothstep(1.0, 0.6, d.y);
        gl_FragColor = vec4(0.07, 0.01, 0.03, a * strength);
      }`,
  })
}

function strapShape() {
  const g = new BufferGeometry()
  const n = STRAP_STEPS + 1
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 6), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(n * 4), 2))
  g.setAttribute('shade', new BufferAttribute(new Float32Array(n * 2), 1))
  const index: number[] = []
  for (let i = 0; i < STRAP_STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  g.setIndex(index)
  return g
}

let parts: Promise<Record<'card' | 'clip' | 'clamp', BufferGeometry>> | undefined

/** Loaded once, and kept for the next card. */
function model() {
  parts ??= new GLTFLoader().loadAsync(badgeUrl).then(({ scene }) => {
    const pick = (name: string) => (scene.getObjectByName(name) as Mesh).geometry
    return { card: pick('card'), clip: pick('clip'), clamp: pick('clamp') }
  })
  // Lost connection? The next card asks again.
  parts.catch(() => { parts = undefined })
  return parts
}

const at = new Vector3()
const along = new Vector3()

function drawStrap(geometry: BufferGeometry, curve: CatmullRomCurve3) {
  const position = geometry.getAttribute('position') as BufferAttribute
  const uv = geometry.getAttribute('uv') as BufferAttribute
  const shade = geometry.getAttribute('shade') as BufferAttribute
  let run = 0
  let lastX = 0
  let lastY = 0
  // Measured from the card up, so the pattern hangs with the card.
  for (let i = 0; i <= STRAP_STEPS; i++) {
    const t = 1 - i / STRAP_STEPS
    curve.getPoint(t, at)
    curve.getTangent(t, along)
    const flat = Math.hypot(along.x, along.y) || 1
    const sx = (-along.y / flat) * STRAP_HALF
    const sy = (along.x / flat) * STRAP_HALF
    if (i > 0) run += Math.hypot(at.x - lastX, at.y - lastY)
    lastX = at.x
    lastY = at.y
    position.setXYZ(i * 2, at.x + sx, at.y + sy, at.z - 0.06)
    position.setXYZ(i * 2 + 1, at.x - sx, at.y - sy, at.z - 0.06)
    uv.setXY(i * 2, run / STRAP_REPEAT, 0)
    uv.setXY(i * 2 + 1, run / STRAP_REPEAT, 1)
    const light = 0.82 + 0.22 * Math.abs(along.y / flat)
    shade.setX(i * 2, light)
    shade.setX(i * 2 + 1, light)
  }
  position.needsUpdate = uv.needsUpdate = shade.needsUpdate = true
}

interface Handlers {
  onReady?: () => void
  onLand?: () => void
  onSlow?: () => void
  onError?: (e: unknown) => void
}

export interface SceneProps extends Handlers {
  art: CardArt
  sim: LanyardSim
  /** Distance of the camera. Further away makes the card smaller. */
  distance?: number
  /** Let people grab the card and throw it around. */
  interactive?: boolean
}

/** Sharp enough for any screen, without asking a 4K laptop to fill eight million pixels a frame. */
const MAX_PIXELS = 5_000_000

const dot = (a: { x: number; y: number }, x: number, y: number) => a.x * x + a.y * y

/**
 * Plain three.js on a canvas of its own: nothing between the page and the
 * graphics card that could hold up the first thing people see.
 */
function hangCard(box: HTMLElement, { art, sim, distance = 18, interactive }: SceneProps, on: Handlers) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  canvas.style.cssText = 'display:block;width:100%;height:100%'
  box.append(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(20, 1, 1, 60)
  camera.position.z = distance

  const paints = {
    paper: paper(texture(art.front), texture(art.back)), brass: brass(), strap: strapPaint(texture(art.strap)), shadow: shadowPaint(),
  }
  const strap = new Mesh(strapShape(), paints.strap)
  const shadow = new Mesh(new PlaneGeometry(), paints.shadow)
  const card = new Group()
  card.matrixAutoUpdate = false
  strap.frustumCulled = shadow.frustumCulled = false
  scene.add(shadow, strap, card)
  const curve = new CatmullRomCurve3(sim.points.slice(0, -1).map((p) => new Vector3(p.x, p.y, p.z)), false, 'centripetal')

  let gone = false
  let raf = 0
  let last = 0
  let phase: 'warming' | 'warm' | 'running' = 'warming'
  let warmAt = 0
  let calm = 0
  let landed = false
  let frames = 0
  let slow = 0
  // Cream shows a shadow more than oxblood does.
  const shade = document.documentElement.classList.contains('dark') ? 0.42 : 0.2
  const grip = { held: false, x: 0, y: 0 }

  function size() {
    const { clientWidth: w, clientHeight: h } = box
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(MAX_PIXELS / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }

  function pose() {
    sim.points.slice(0, -1).forEach((p, i) => curve.points[i].set(p.x, p.y, p.z))
    drawStrap(strap.geometry, curve)
    const { hook } = sim
    const { across, up, out } = cardAxes(sim)
    card.matrix.set(across.x, up.x, out.x, hook.x, across.y, up.y, out.y, hook.y, across.z, up.z, out.z, hook.z, 0, 0, 0, 1)
    card.matrixWorldNeedsUpdate = true
    // Comes in with the card, not ahead of it, and is narrow when the card is edge on.
    paints.shadow.uniforms.strength.value = shade * Math.max(0, Math.min(1, (4.6 - hook.y) / 2.4))
    shadow.scale.set(2.9 * (0.25 + 0.75 * Math.hypot(across.x, across.y)), 3.7, 1)
    shadow.rotation.z = Math.atan2(up.y, up.x) - Math.PI / 2
    shadow.position.set(hook.x - up.x * 1.6 + 0.3, hook.y - up.y * 1.6 - 0.35, -1.6)
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const delta = last ? (now - last) / 1000 : 0
    last = now
    if (phase === 'warm') {
      warmAt ||= now
      // The first frames still upload things. Let go once two in a row come on time.
      calm = delta > 0 && delta < 0.034 ? calm + 1 : calm - 0.1
      if (calm >= 2 || now - warmAt > 1200) {
        phase = 'running'
        on.onReady?.()
      }
    } else if (phase === 'running') {
      sim.step(delta)
      if (frames < PACE_FRAMES) {
        frames++
        if (delta > SLOW_FRAME) slow++
        if (frames === PACE_FRAMES && slow > PACE_FRAMES / 2) on.onSlow?.()
      }
      if (sim.landed && !landed) {
        landed = true
        on.onLand?.()
      }
    }
    if (gone || phase === 'warming') return
    pose()
    renderer.render(scene, camera)
  }

  /** Where the pointer meets the plane the card hangs in. */
  function reach(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    const unit = r.height / viewHeight(distance)
    return { x: (e.clientX - r.left - r.width / 2) / unit, y: -(e.clientY - r.top - r.height / 2) / unit }
  }
  function onCard({ x, y }: { x: number; y: number }) {
    const { up } = cardAxes(sim)
    const dx = x - sim.hook.x
    const dy = y - sim.hook.y
    const down = -dot(up, dx, dy)
    return down > -0.2 && down < 2.8 && Math.abs(dot({ x: up.y, y: -up.x }, dx, dy)) < 0.95
  }
  const down = (e: PointerEvent) => {
    const p = reach(e)
    if (!onCard(p)) return
    canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor = 'grabbing'
    Object.assign(grip, { held: true, x: sim.tail.x - p.x, y: sim.tail.y - p.y })
  }
  const move = (e: PointerEvent) => {
    const p = reach(e)
    if (grip.held) sim.hold({ x: p.x + grip.x, y: p.y + grip.y, z: 0 })
    else canvas.style.cursor = onCard(p) ? 'grab' : ''
  }
  const letGo = () => {
    if (!grip.held) return
    grip.held = false
    canvas.style.cursor = ''
    sim.release()
  }
  if (interactive) {
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(end, letGo)
  }
  // The graphics card was taken away, by the system or another tab.
  const lost = () => { if (!gone) on.onError?.(new Error('WebGL context lost')) }
  canvas.addEventListener('webglcontextlost', lost)

  const watch = new ResizeObserver(size)
  watch.observe(box)
  size()
  raf = requestAnimationFrame(frame)

  model().then(async (parts) => {
    if (gone) return
    const body = new Group()
    body.position.y = -2.7
    body.scale.setScalar(2.25)
    body.add(new Mesh(parts.card, paints.paper), new Mesh(parts.clip, paints.brass), new Mesh(parts.clamp, paints.brass))
    body.children.forEach((m) => { m.frustumCulled = false })
    card.add(body)
    for (const p of [paints.paper, paints.strap]) {
      for (const u of Object.values(p.uniforms)) renderer.initTexture(u.value as Texture)
    }
    renderer.initTexture(paints.brass.matcap!)
    await renderer.compileAsync(scene, camera)
    if (!gone) phase = 'warm'
  }).catch((e) => { if (!gone) on.onError?.(e) })

  return () => {
    gone = true
    cancelAnimationFrame(raf)
    watch.disconnect()
    strap.geometry.dispose()
    shadow.geometry.dispose()
    for (const p of [paints.paper, paints.strap]) {
      for (const u of Object.values(p.uniforms)) (u.value as Texture).dispose()
    }
    paints.brass.matcap?.dispose()
    renderer.dispose()
    // Hand the graphics card back now, not whenever the garbage collector gets round to it.
    renderer.forceContextLoss()
    canvas.remove()
  }
}

/** The card on its strap, in 3D. The simulation comes from outside so the page can talk to it. */
export default function LanyardScene(props: SceneProps) {
  const box = useRef<HTMLDivElement>(null)
  const { art, sim, distance, interactive } = props
  const onReady = useEffectEvent(() => props.onReady?.())
  const onLand = useEffectEvent(() => props.onLand?.())
  const onSlow = useEffectEvent(() => props.onSlow?.())
  const onError = useEffectEvent((e: unknown) => props.onError?.(e))

  useEffect(() => {
    const on = { onReady: () => onReady(), onLand: () => onLand(), onSlow: () => onSlow(), onError: (e: unknown) => onError(e) }
    try {
      return hangCard(box.current!, { art, sim, distance, interactive }, on)
    } catch (e) {
      // No WebGL here: old devices, some privacy modes.
      on.onError(e)
    }
  }, [art, sim, distance, interactive])

  return <div ref={box} className="absolute inset-0" />
}
