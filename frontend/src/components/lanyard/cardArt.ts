import { brand } from '../../config/brand'
import type { Order } from '../../types'

export interface CardArt { front: HTMLCanvasElement; back: HTMLCanvasElement; strap: HTMLCanvasElement }

/** The proportions of the 3D card's face. The texture itself is slightly narrower and gets stretched to fit. */
const W = 716
const H = 1000
const TEXTURE = { width: 768, height: 1160 }

/* Printed, not themed: the pass looks the same in light and dark. */
const INK = '#4A0F20'
const CREAM = '#FFF6E6'
const MUSTARD = '#E9B23C'

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function draw(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.textAlign = 'center'
    paint(ctx)
  }
  return canvas
}

function drawFace(paint: (ctx: CanvasRenderingContext2D) => void) {
  return draw(TEXTURE.width, TEXTURE.height, (ctx) => {
    ctx.scale(TEXTURE.width / W, TEXTURE.height / H)
    paint(ctx)
  })
}

/** Shrinks, then trims, so a long name never runs off the card. */
function fitText(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, font: (px: number) => string, max = W - 110) {
  let px = size
  ctx.font = font(px)
  while (ctx.measureText(text).width > max && px > size * 0.6) ctx.font = font(--px)
  let shown = text
  while (ctx.measureText(shown).width > max && shown.length > 1) shown = `${shown.slice(0, -2).trimEnd()}…`
  ctx.fillText(shown, W / 2, y)
}

const display = (px: number) => `${px}px Shrikhand, "Cooper Black", serif`
const ui = (weight: number) => (px: number) => `${weight} ${px}px "Figtree Variable", system-ui, sans-serif`

/** On a slow connection the card is printed with what has arrived by then. */
const PARTS_MS = 6000
const inTime = <T,>(part: Promise<T>) =>
  Promise.race([part.catch(() => null), new Promise<null>((resolve) => setTimeout(resolve, PARTS_MS, null))])

function loadParts() {
  // Nothing that is late or missing is a reason to go without a card.
  return Promise.all([
    // index.html asks for it early, under the same address.
    inTime(loadImage('/logo-card.webp')),
    inTime(document.fonts.load(display(100), `0123456789Welcome${brand.name}`)),
    inTime(document.fonts.load(ui(700)(50), 'Aa')),
  ])
}

const TAU = Math.PI * 2

/** Rays behind the logo, like an old matchbox label. */
function drawRays(ctx: CanvasRenderingContext2D, y: number, colour: string) {
  const rays = 18
  ctx.fillStyle = colour
  for (let i = 0; i < rays; i++) {
    const from = (i / rays) * TAU
    ctx.beginPath()
    ctx.moveTo(W / 2, y)
    ctx.arc(W / 2, y, 900, from, from + TAU / rays / 2)
    ctx.fill()
  }
}

/** The card that drops in when the site opens. */
export async function drawWelcomeCard(): Promise<CardArt> {
  const [logo] = await loadParts()
  const front = drawFace((ctx) => {
    ctx.fillStyle = MUSTARD
    ctx.fillRect(0, 0, W, H)
    drawRays(ctx, 420, '#F2C35C')
    ctx.fillStyle = CREAM
    ctx.beginPath()
    ctx.arc(W / 2, 420, 262, 0, TAU)
    ctx.fill()
    ctx.lineWidth = 12
    ctx.strokeStyle = INK
    ctx.stroke()
    if (logo) {
      const w = 370
      const h = (w * logo.height) / logo.width
      ctx.drawImage(logo, W / 2 - w / 2, 420 - h / 2, w, h)
    }
    // The counter it all sits on.
    ctx.fillStyle = INK
    ctx.fillRect(0, 752, W, H - 752)
    ctx.fillStyle = CREAM
    fitText(ctx, 'Welcome', 916, 136, display)
  })
  return { front, ...drawReverse(logo) }
}

/** Draws both faces of the order pass and its strap. */
export async function drawPass(order: Order): Promise<CardArt> {
  const [logo] = await loadParts()
  const front = drawFace((ctx) => {
    ctx.fillStyle = CREAM
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = MUSTARD
    ctx.fillRect(0, 0, W, 330)
    if (logo) ctx.drawImage(logo, W / 2 - 120, 92, 240, (240 * logo.height) / logo.width)

    ctx.fillStyle = INK
    ctx.font = ui(700)(54)
    ctx.fillText('Order', W / 2, 430)
    fitText(ctx, String(order.orderNumber), 640, 250, display)

    ctx.fillRect(0, 730, W, H - 730)
    ctx.fillStyle = CREAM
    fitText(ctx, order.contactName ?? brand.name, 840, 76, ui(800))
    ctx.fillStyle = MUSTARD
    fitText(ctx, order.fulfilment === 'PICKUP' ? 'Pickup' : `Delivery${order.area ? ` to ${order.area}` : ''}`, 916, 52, ui(700))
  })

  return { front, ...drawReverse(logo) }
}

function drawReverse(logo: HTMLImageElement | null) {
  const back = drawFace((ctx) => {
    ctx.fillStyle = INK
    ctx.fillRect(0, 0, W, H)
    if (logo) ctx.drawImage(logo, W / 2 - 210, 240, 420, (420 * logo.height) / logo.width)
    ctx.fillStyle = CREAM
    fitText(ctx, brand.name, 810, 118, display)
  })

  // Repeats along the strap.
  const strap = draw(1024, 250, (ctx) => {
    ctx.fillStyle = MUSTARD
    ctx.fillRect(0, 0, 1024, 250)
    ctx.fillStyle = INK
    ctx.font = display(150)
    ctx.fillText(brand.name, 512, 176)
  })

  return { back, strap }
}
