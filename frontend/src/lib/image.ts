const MARKER = '/image/upload/'

function split(url: string) {
  if (!url.includes('res.cloudinary.com') || !url.includes(MARKER)) return null
  const [base, rest] = url.split(MARKER)
  // Leave URLs alone when they already carry a transform.
  return /^[a-z]{1,2}_[^/]+\//.test(rest) ? null : { base, rest }
}

/** Square, right-sized, modern-format version of a Cloudinary photo. Other URLs pass through. */
export function optimizedImage(url: string | null | undefined, width: number) {
  if (!url) return null
  const parts = split(url)
  return parts ? `${parts.base}${MARKER}f_auto,q_auto,c_fill,w_${width},h_${width}/${parts.rest}` : url
}

/**
 * The width to request for a photo shown at `size` CSS px. Only four steps, so
 * the menu, sheet and cart reuse each other's downloads instead of fetching anew.
 */
export function photoWidth(size: number) {
  return size <= 80 ? 160 : size <= 160 ? 400 : size <= 480 ? 800 : 1200
}

/** Same, but keeps the original proportions and never upscales. For wide photos. */
export function wideImage(url: string, width: number) {
  const parts = split(url)
  return parts ? `${parts.base}${MARKER}f_auto,q_auto,c_limit,w_${width}/${parts.rest}` : url
}

/** How much of a wide photo, from its right edge, foodImage() keeps. */
export const FOOD_CROP = 0.62

/**
 * The food end of a wide photo, without the empty slate on its left. On a phone
 * that slate would be off screen, so all of the bytes go to the food.
 */
export function foodImage(url: string, width: number) {
  const parts = split(url)
  return parts ? `${parts.base}${MARKER}f_auto,q_auto,c_crop,g_east,w_${FOOD_CROP},h_1.0/c_limit,w_${width}/${parts.rest}` : url
}

/**
 * Pizzas are photographed from directly above, so each can be clipped to a
 * perfect disc. Centre and radius are fractions of the photo, measured per image.
 * A pizza without an entry here simply shows as a normal square photo.
 */
const DISCS: Record<string, [cx: number, cy: number, r: number]> = {
  Kabab_Pizza: [0.501, 0.496, 0.426],
  Malai_Boti_Pizza: [0.499, 0.49, 0.43],
  Afghani_Pizza: [0.502, 0.495, 0.435],
  Peri_Peri_Pizza: [0.496, 0.495, 0.433],
  Euro_Pizza: [0.497, 0.497, 0.433],
  Chicken_Supreme: [0.494, 0.494, 0.449],
  Cheese_Lover: [0.501, 0.506, 0.432],
  Veggie_Pizza: [0.496, 0.499, 0.433],
  Crown_Crust_Pizza: [0.502, 0.495, 0.432],
  Donner_Pizza: [0.499, 0.494, 0.452],
  Lazani_Pizza: [0.497, 0.494, 0.456],
  Chicken_Tikka_Pizza: [0.496, 0.492, 0.451],
  Chicken_Fajita_Pizza: [0.497, 0.499, 0.44],
}

function measured(url: string | null | undefined) {
  if (!url || !split(url)) return null
  return DISCS[url.slice(url.lastIndexOf('/') + 1).replace(/\.\w+$/, '')] ?? null
}

/** Cuts the pizza out of its photo without moving it, ready to turn around its own middle. */
export function crustOf(url: string | null | undefined) {
  const disc = measured(url)
  if (!disc) return null
  const [x, y, r] = disc.map((n) => `${(n * 100).toFixed(2)}%`)
  return { clipPath: `circle(${r} at ${x} ${y})`, transformOrigin: `${x} ${y}` }
}

export function discFor(url: string | null | undefined) {
  const disc = measured(url)
  if (!disc) return null
  const [cx, cy, r] = disc
  // Trim 1.5% so no sliver of slate shows at the crust.
  const size = 0.5 / (r * 0.985)
  return { width: `${size * 100}%`, left: `${(0.5 - cx * size) * 100}%`, top: `${(0.5 - cy * size) * 100}%` }
}
