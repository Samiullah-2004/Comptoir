import { prefersReducedMotion } from '../../lib/motion'

export interface Box { left: number; top: number; width: number; height: number }

const FLIGHT: KeyframeAnimationOptions = { duration: 400, easing: 'cubic-bezier(0.22, 0.9, 0.3, 1)', fill: 'both' }

/** A copy of a photo that can fly over everything, open dialogs included. */
export function ghostOf(source: HTMLElement, at: Box) {
  const ghost = source.cloneNode(true) as HTMLElement
  ghost.setAttribute('aria-hidden', 'true')
  ghost.setAttribute('popover', 'manual')
  Object.assign(ghost.style, {
    position: 'fixed', inset: 'auto', left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px`,
    maxWidth: 'none', margin: '0', padding: '0', border: '0', overflow: 'hidden', visibility: 'visible',
    pointerEvents: 'none', zIndex: '60', transform: 'none', transition: 'none',
  })
  ghost.querySelectorAll('img').forEach((img) => { img.alt = '' })
  document.body.append(ghost)
  // The top layer: above a <dialog>, whichever opened first.
  ghost.showPopover?.()
  return ghost
}

const plateOf = (dishId: string) => document.querySelector<HTMLElement>(`[data-dish-photo="${CSS.escape(dishId)}"]`)

function onScreen(plate: HTMLElement | null) {
  const box = plate?.getBoundingClientRect()
  // Clear of the header and the category bar, or the photo would come out from under them.
  return !!box && box.width > 0 && box.top > 60 && box.top < window.innerHeight - 60
}

/** Where an element rests, ignoring whatever transform its sheet is moving with. */
function restingBox(el: HTMLElement): Box {
  let left = 0
  let top = 0
  for (let at: HTMLElement | null = el; at && at.tagName !== 'DIALOG'; at = at.offsetParent as HTMLElement | null) {
    left += at.offsetLeft
    top += at.offsetTop
  }
  return { left, top, width: el.offsetWidth, height: el.offsetHeight }
}

function turnOf(el: HTMLElement) {
  const pizza = el.querySelector('[data-turns]')
  if (!pizza) return 0
  const m = new DOMMatrixReadOnly(getComputedStyle(pizza).transform)
  return (Math.atan2(m.b, m.a) * 180) / Math.PI
}

/**
 * Moves a full-size copy from one box to another. Handed to the compositor as whole
 * transforms, so it keeps gliding while the page behind it is busy.
 */
function fly(source: HTMLElement, from: Box, to: Box, turn: [number, number], onLand: () => void) {
  const ghost = ghostOf(source, to)
  const x = from.left + from.width / 2 - (to.left + to.width / 2)
  const y = from.top + from.height / 2 - (to.top + to.height / 2)
  const flight = ghost.animate({ transform: [`translate(${x}px, ${y}px) scale(${from.width / to.width})`, 'none'] }, FLIGHT)
  ghost.querySelector('[data-turns]')?.animate({ transform: turn.map((deg) => `rotate(${deg}deg)`) }, FLIGHT)
  let landed = false
  const land = () => {
    if (landed) return
    landed = true
    ghost.remove()
    onLand()
  }
  flight.finished.then(land, land)
  return { ghost, land }
}

/**
 * The photo leaves its card and becomes the one in the sheet. Returns null when there is
 * no card to leave from; the sheet then opens the ordinary way.
 */
export function flyIntoSheet(dishId: string, target: HTMLElement) {
  const plate = plateOf(dishId)
  const card = plate?.firstElementChild as HTMLElement | null
  if (!plate || !card || !onScreen(plate) || prefersReducedMotion()) return null
  const { ghost, land } = fly(card, card.getBoundingClientRect(), restingBox(target), [turnOf(card), 0], () => { target.style.visibility = '' })
  ghost.style.borderRadius = getComputedStyle(target).borderRadius
  target.style.visibility = 'hidden'
  // The card's place stays empty while its photo is out.
  plate.style.visibility = 'hidden'
  return {
    /** Lands at once and fills the card again. Call it when the sheet closes, before flyBackToCard. */
    end: () => {
      land()
      plate.style.visibility = ''
    },
  }
}

/** And back again when the sheet closes. */
export function flyBackToCard(dishId: string, source: HTMLElement) {
  const plate = plateOf(dishId)
  const card = plate?.firstElementChild as HTMLElement | null
  if (!plate || !card) return
  const from = source.getBoundingClientRect()
  if (!onScreen(plate) || prefersReducedMotion() || from.top > window.innerHeight || from.bottom < 0) return
  const { ghost } = fly(source, from, card.getBoundingClientRect(), [0, turnOf(card)], () => { plate.style.visibility = '' })
  ghost.style.borderRadius = getComputedStyle(card).borderRadius
  source.style.visibility = 'hidden'
  plate.style.visibility = 'hidden'
}
