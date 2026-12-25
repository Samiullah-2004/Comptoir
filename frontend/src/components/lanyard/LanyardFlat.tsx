import { useEffect, useEffectEvent, useRef } from 'react'
import type { CardArt } from './cardArt'
import { cardAxes, type LanyardSim } from './sim'
import { viewHeight } from './view'

/** The print on the card, in the model's units: its width, and how far it hangs below the hook. */
const FACE = { width: 1.612, height: 2.25, top: 0.4 }

interface Spot { x: number; y: number }

/** Bends the printed strap along the line by laying it down in short slices, from the card up. */
function strapSlices(ctx: CanvasRenderingContext2D, print: HTMLCanvasElement, line: Spot[], wide: number) {
  const scale = wide / print.height
  const path: Spot[] = [line[line.length - 1]]
  // Curves through the middle of each link, so the strap bends and never kinks.
  for (let i = line.length - 2; i > 0; i--) {
    const from = i === line.length - 2 ? line[i + 1] : { x: (line[i].x + line[i + 1].x) / 2, y: (line[i].y + line[i + 1].y) / 2 }
    const to = i === 1 ? line[0] : { x: (line[i].x + line[i - 1].x) / 2, y: (line[i].y + line[i - 1].y) / 2 }
    for (let k = 1; k <= 6; k++) {
      const t = k / 6
      const a = (1 - t) * (1 - t)
      const b = 2 * t * (1 - t)
      path.push({ x: a * from.x + b * line[i].x + t * t * to.x, y: a * from.y + b * line[i].y + t * t * to.y })
    }
  }
  ctx.beginPath()
  path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.lineWidth = wide
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#E9B23C'
  ctx.stroke()
  let run = 0
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1]
    const long = Math.hypot(path[i].x - from.x, path[i].y - from.y)
    if (from.y < -wide && path[i].y < -wide) break
    // Folded over for a moment: plain strap, because print would come out in tatters.
    const next = path[i + 1] ?? path[i]
    const turn = Math.abs(Math.atan2((path[i].x - from.x) * (next.y - path[i].y) - (path[i].y - from.y) * (next.x - path[i].x),
      (path[i].x - from.x) * (next.x - path[i].x) + (path[i].y - from.y) * (next.y - path[i].y)))
    if (turn * wide > long * 1.4) {
      run += long
      continue
    }
    ctx.save()
    ctx.translate(from.x, from.y)
    ctx.rotate(Math.atan2(path[i].y - from.y, path[i].x - from.x))
    // A slice can run over the end of the print and start again.
    let done = 0
    while (done < long) {
      const at = ((run + done) / scale) % print.width
      const part = Math.min(long - done, (print.width - at) * scale)
      // A hair longer than needed, so no gap shows on the outside of a bend.
      ctx.drawImage(print, at, 0, Math.max(1, part / scale), print.height, done - 0.5, -wide / 2, part + 1.5, wide)
      done += Math.max(part, 0.5)
    }
    ctx.restore()
    run += long
  }
}

interface Props {
  art: CardArt
  sim: LanyardSim
  distance?: number
  onReady?: () => void
  onLand?: () => void
}

/**
 * The same card and the same fall without WebGL: a line and two pictures. For
 * devices that have no 3D, or are not ready with it in time.
 */
export default function LanyardFlat({ art, sim, distance = 18, onReady, onLand }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const strap = useRef<HTMLCanvasElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const ready = useEffectEvent(() => onReady?.())
  const land = useEffectEvent(() => onLand?.())

  useEffect(() => {
    const [front, back] = card.current!.querySelectorAll('div')
    const faces = [art.front, art.back]
    for (const face of faces) Object.assign(face.style, { width: '100%', height: '100%', display: 'block' })
    front.append(art.front)
    back.append(art.back)
    return () => faces.forEach((f) => f.remove())
  }, [art])

  useEffect(() => {
    const canvas = strap.current!
    // Held on to: one more frame can come after React has let go of them.
    const room = box.current!
    const badge = card.current!
    const ctx = canvas.getContext('2d')
    let last = 0
    let landed = false
    let raf = requestAnimationFrame(function draw(now) {
      if (!last) ready()
      raf = requestAnimationFrame(draw)
      const { clientWidth: w, clientHeight: h } = room
      const dpr = Math.min(2, devicePixelRatio)
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      const unit = h / viewHeight(distance)
      if (last) sim.step((now - last) / 1000)
      last = now
      if (sim.landed && !landed) {
        landed = true
        land()
      }
      const px = (x: number) => w / 2 + x * unit
      const py = (y: number) => h / 2 - y * unit
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, w, h)
        strapSlices(ctx, art.strap, sim.points.slice(0, -1).map((p) => ({ x: px(p.x), y: py(p.y) })), 0.34 * unit)
      }
      const { across: a, up: u, out: o } = cardAxes(sim)
      // The page's y runs down, so the middle column and row change sign.
      badge.style.transform = `matrix3d(${a.x},${-a.y},${a.z},0,${-u.x},${u.y},${-u.z},0,${o.x},${-o.y},${o.z},0,${px(sim.hook.x)},${py(sim.hook.y)},${sim.hook.z * unit},1)`
      badge.style.visibility = 'visible'
      badge.style.setProperty('--unit', `${unit}px`)
    })
    return () => cancelAnimationFrame(raf)
  }, [art, sim, distance])

  return (
    <div ref={box} className="absolute inset-0 overflow-hidden" style={{ perspective: `${distance * 16}vh` }}>
      <canvas ref={strap} className="absolute inset-0 h-full w-full" />
      <div ref={card} className="invisible absolute left-0 top-0 transform-3d [--unit:100px]">
        {[0, 180].map((turn) => (
          <div
            key={turn} className="absolute overflow-hidden rounded-[calc(var(--unit)*0.12)] backface-hidden shadow-[0_20px_40px_-12px_rgba(0,0,0,0.5)]"
            style={{ width: `calc(var(--unit) * ${FACE.width})`, height: `calc(var(--unit) * ${FACE.height})`, left: `calc(var(--unit) * ${-FACE.width / 2})`, top: `calc(var(--unit) * ${FACE.top})`, transform: `rotateY(${turn}deg)` }}
          />
        ))}
        <span className="absolute h-[calc(var(--unit)*0.5)] w-[calc(var(--unit)*0.2)] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#A56B22] via-[#FFE7A6] to-[#8A5418]" />
      </div>
    </div>
  )
}
