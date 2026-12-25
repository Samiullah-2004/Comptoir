/**
 * Everything specific to one restaurant. To pitch Comptoir to a new client,
 * change this file and the colours at the top of index.css, then reseed the menu.
 * The contact details below are placeholders.
 */
export const brand = {
  name: 'Comptoir',
  logo: '/logo-mark.webp',
  headline: 'Pizza, burgers and BBQ, made when you order.',
  intro: 'Choose your food, pay by card or cash, and follow it from our kitchen to you.',
  phone: { display: '0300 0000000', href: 'tel:+923000000000' },
  address: '12 Sample Street, Gulberg, Lahore',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=Gulberg+Lahore',
  hours: 'Every day, 12 pm to 1 am',
  /** Areas offered in the delivery form. */
  deliveryAreas: ['Gulberg', 'Model Town', 'DHA', 'Johar Town', 'Cantt', 'Garden Town'],
  isDemo: true,
  /** The little chef who answers questions in the corner. */
  assistant: { name: 'Chef Comti' },
} as const

const PHOTOS = 'https://res.cloudinary.com/uzxk7ify/image/upload'

/** Wide photos that open a menu category. Keyed by category name; optional per category. */
export const categoryBanners: Record<string, { image: string; line: string }> = {
  Burgers: { image: `${PHOTOS}/Jumbo_Zinger_Hero`, line: 'Crisp outside, juicy inside, stacked to order.' },
  'Classic Pizza': { image: `${PHOTOS}/Crown_Crust_Pizza_Hero`, line: 'Stretched, topped and baked after you tap order.' },
  'Bar-B-Q': { image: `${PHOTOS}/Chicken_Tikka_Boti_Hero`, line: 'Over live coals, turned by hand.' },
  'Fries, Pasta & Sides': { image: `${PHOTOS}/Macroni_Creamy_Pasta_Hero`, line: 'The things everyone reaches for first.' },
}

/**
 * The dishes that open the home page. Written here rather than fetched so the
 * first screen is complete even while the API is waking up. `name` must match a
 * dish on the menu for its price and Add button to appear. The photos are wide,
 * with empty slate on the left; `food` is where the food itself sits in them:
 * left, top, right and bottom as fractions, so it can be centred on any screen.
 */
export const signatureDishes = [
  { name: 'Jumbo Zinger', lines: ['Jumbo', 'Zinger'], image: `${PHOTOS}/Jumbo_Zinger_Hero`, thumb: `${PHOTOS}/Jumbo_Zinger`, food: [0.53, 0.18, 0.995, 0.765], field: '#020202', air: 'steam' },
  { name: 'Crown Crust Pizza', lines: ['Crown Crust', 'Pizza'], image: `${PHOTOS}/Crown_Crust_Pizza_Hero`, thumb: `${PHOTOS}/Crown_Crust_Pizza`, food: [0.48, 0.045, 0.982, 0.945], round: true, quiet: 0.47, air: 'embers' },
  { name: 'Chicken Tikka Boti', lines: ['Chicken', 'Tikka Boti'], image: `${PHOTOS}/Chicken_Tikka_Boti_Hero`, thumb: `${PHOTOS}/Chicken_Tikka_Boti`, food: [0.655, 0.05, 0.94, 0.94], air: 'embers' },
  { name: 'Macroni Creamy Pasta', lines: ['Macroni', 'Creamy Pasta'], image: `${PHOTOS}/Macroni_Creamy_Pasta_Hero`, thumb: `${PHOTOS}/Macroni_Creamy_Pasta`, food: [0.583, 0.165, 0.993, 0.878], round: true, air: 'steam' },
] as const satisfies readonly SignatureDish[]

export interface SignatureDish {
  name: string
  /** The name as it is set on the stage, always two lines. */
  lines: readonly [string, string]
  image: string
  thumb: string
  food: readonly [left: number, top: number, right: number, bottom: number]
  /** Seen from above, so it can stand alone on the slate. */
  round?: boolean
  /** The slate around this photo, where it is not the usual --color-slate. */
  field?: string
  /** This much of the photo, from the left, is too bright or uneven to sit behind the words. */
  quiet?: number
  /** What rises off the food. */
  air: 'embers' | 'steam'
}

/** Round pizzas for the account and tracking pages. `stage` is the backdrop: keep it dark enough for cream text (4.5:1). */
export const heroDishes = [
  { name: 'Peri Peri Pizza', image: `${PHOTOS}/Peri_Peri_Pizza`, stage: '#8F2A12' },
  { name: 'Afghani Pizza', image: `${PHOTOS}/Afghani_Pizza`, stage: '#46501C' },
  { name: 'Euro Pizza', image: `${PHOTOS}/Euro_Pizza`, stage: '#5E1228' },
  { name: 'Chicken Supreme', image: `${PHOTOS}/Chicken_Supreme`, stage: '#7E5209' },
  { name: 'Malai Boti Pizza', image: `${PHOTOS}/Malai_Boti_Pizza`, stage: '#5B3A22' },
]
