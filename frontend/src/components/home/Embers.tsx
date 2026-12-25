import { useEffect, useRef } from 'react'
import type { SignatureDish } from '../../config/brand'

type Air = SignatureDish['air']

interface Particle { air: Air; x: number; y: number; vx: number; vy: number; size: number; sway: number; age: number; life: number }

const MOST: Record<Air, number> = { embers: 24, steam: 6 }
/** New ones per second. */
const RATE: Record<Air, number> = { embers: 6, steam: 1.1 }

/** A soft dot, drawn once and stamped many times: far cheaper than a gradient per particle. */
function sprite(size: number, stops: [number, string][]) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const fill = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  stops.forEach(([at, colour]) => fill.addColorStop(at, colour))
  g.fillStyle = fill
  g.fillRect(0, 0, size, size)
  return c
}

function spawn(air: Air, w: number, h: number): Particle {
  const r = Math.random
  return air === 'embers'
    ? { air, x: w * (0.12 + r() * 0.76), y: h * (0.55 + r() * 0.45), vx: (r() - 0.5) * 14, vy: -(26 + r() * 46), size: 9 + r() * r() * 20, sway: r() * 6, age: 0, life: 3 + r() * 3 }
    : { air, x: w * (0.34 + r() * 0.32), y: h * (0.4 + r() * 0.2), vx: (r() - 0.5) * 8, vy: -(20 + r() * 14), size: Math.min(w, h) * (0.24 + r() * 0.16), sway: r() * 6, age: 0, life: 4.5 + r() * 2 }
}

/** A few sparks or wisps of steam over the food. Decoration only: it stops whenever nobody can see it. */
export default function Embers({ air, active }: { air: Air; active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const particles = useRef<Particle[]>([])

  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    if (!el || !g || !active) return
    const art = {
      embers: sprite(32, [[0, 'rgba(255,236,190,1)'], [0.2, 'rgba(255,184,84,1)'], [0.34, 'rgba(244,110,30,0.45)'], [0.62, 'rgba(240,96,24,0.12)'], [1, 'rgba(240,96,24,0)']]),
      steam: sprite(128, [[0, 'rgba(255,250,244,0.5)'], [0.5, 'rgba(255,250,244,0.18)'], [1, 'rgba(255,250,244,0)']]),
    }
    const scale = Math.min(window.devicePixelRatio, 1.5)
    let w = 0
    let h = 0
    const fit = () => {
      w = el.clientWidth
      h = el.clientHeight
      el.width = w * scale
      el.height = h * scale
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)

    let due = 0.9
    let before = performance.now()
    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw)
      const dt = Math.min(0.05, Math.max(0, now - before) / 1000)
      before = now
      due += dt * RATE[air]
      particles.current = particles.current.filter((p) => p.age < p.life && p.y > -p.size)
      if (due >= 1) {
        due = 0
        const most = w < 500 ? MOST[air] / 2 : MOST[air]
        if (particles.current.filter((p) => p.air === air).length < most) particles.current.push(spawn(air, w, h))
      }
      g.setTransform(scale, 0, 0, scale, 0, 0)
      g.clearRect(0, 0, w, h)
      for (const p of particles.current) {
        p.age += dt
        p.x += (p.vx + Math.sin(p.age * 1.7 + p.sway) * 12) * dt
        p.y += p.vy * dt
        const t = Math.min(1, p.age / p.life)
        const ember = p.air === 'embers'
        // Sparks flicker as they burn out; steam only swells and thins.
        g.globalAlpha = Math.sin(Math.PI * t) * (ember ? 0.75 + 0.25 * Math.sin(p.age * 9 + p.sway) : 0.46)
        const size = ember ? p.size * (1 - t * 0.5) : p.size * (0.7 + t)
        g.drawImage(art[p.air], p.x - size / 2, p.y - size / 2, size, size)
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
    }
  }, [air, active])

  return <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
}
