import { useEffect, type RefObject } from 'react'
import { motionValue, springValue, styleEffect } from 'framer-motion'
import { prefersReducedMotion } from '../../lib/motion'

const FOLLOW = { stiffness: 260, damping: 24 }
const COAST = { stiffness: 60, damping: 14 }
const MAX_DEG = 11

interface Parts {
  /** Leans towards the pointer. Its parent should set `perspective`. */
  plate: HTMLElement
  /** The pizza, if there is one to turn. */
  pizza: HTMLElement | null
  glare: HTMLElement | null
}

function build({ plate, pizza, glare }: Parts) {
  const goal = { rx: motionValue(0), ry: motionValue(0), scale: motionValue(1), turn: motionValue(0), x: motionValue(0), y: motionValue(0), light: motionValue(0) }
  const rx = springValue(goal.rx, FOLLOW)
  const ry = springValue(goal.ry, FOLLOW)
  const scale = springValue(goal.scale, FOLLOW)
  const x = springValue(goal.x, FOLLOW)
  const y = springValue(goal.y, FOLLOW)
  const stops = [styleEffect(plate, { rotateX: rx, rotateY: ry, scale })]
  if (glare) stops.push(styleEffect(glare, { x, y, opacity: springValue(goal.light, FOLLOW) }))
  if (pizza) stops.push(styleEffect(pizza, { rotate: springValue(goal.turn, COAST) }))
  return { goal, stop: () => stops.forEach((stop) => stop()) }
}

/**
 * A plate that leans under the mouse, with the light moving over it. A pizza also turns
 * as if the pointer were dragging its rim. Built on first hover, so a page of forty
 * dishes pays only for the ones that are touched. Touch screens skip all of it.
 */
export function useTilt(area: RefObject<HTMLElement | null>, plate: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const zone = area.current
    if (!zone || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || prefersReducedMotion()) return
    let made: ReturnType<typeof build> | null = null
    let last: { x: number; y: number } | null = null

    function onMove(e: PointerEvent) {
      const el = plate.current
      if (!el?.parentElement || e.pointerType === 'touch') return
      made ??= build({ plate: el, pizza: el.querySelector<HTMLElement>('[data-turns]'), glare: el.querySelector('[data-glare]') })
      // The parent never moves, so the lean cannot feed back into the measurement.
      const box = el.parentElement.getBoundingClientRect()
      const r = box.width / 2
      const x = e.clientX - box.left - r
      const y = e.clientY - box.top - box.height / 2
      const nx = Math.max(-1, Math.min(1, x / r))
      const ny = Math.max(-1, Math.min(1, y / r))
      const { goal } = made
      goal.rx.set(-ny * MAX_DEG)
      goal.ry.set(nx * MAX_DEG)
      goal.scale.set(1.03)
      goal.x.set(nx * r * 0.7)
      goal.y.set(ny * r * 0.7)
      goal.light.set(1)
      // How far the pointer moved around the centre: nothing in the middle, most at the rim.
      if (last) goal.turn.set(goal.turn.get() + (((x * (y - last.y) - y * (x - last.x)) / (r * r)) * 180) / Math.PI * 1.1)
      last = { x, y }
    }

    function onLeave() {
      last = null
      if (!made) return
      const { goal } = made
      goal.rx.set(0)
      goal.ry.set(0)
      goal.scale.set(1)
      goal.light.set(0)
    }

    zone.addEventListener('pointermove', onMove)
    zone.addEventListener('pointerleave', onLeave)
    return () => {
      zone.removeEventListener('pointermove', onMove)
      zone.removeEventListener('pointerleave', onLeave)
      made?.stop()
    }
  }, [area, plate])
}
