import type { Category } from '../types'

/** Spellings people actually type for the same dish. */
const ALIASES: [RegExp, string][] = [
  [/\bk[ae]b+[aeo]+bs?\b/g, 'kabab'],
  [/\bsha*w[ae]r+ma?h?s?\b/g, 'shawarma'],
  [/\b(coke|coca|cola|pepsi)\b/g, 'coca cola'],
  [/\b(soda|soft drinks?|beverages?)\b/g, 'drinks'],
  [/\bchips\b/g, 'fries'],
  [/\b(bbq|barbe[qc]ue|bar b q)\b/g, 'bar b q'],
  [/\bmac+[aeo]ro+n+i?\b/g, 'macroni'],
  [/\bparath?a?s?\b/g, 'paratha'],
]

function normalise(text: string) {
  let t = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  for (const [pattern, word] of ALIASES) t = t.replace(pattern, word)
  return t
}

/** Every word must match the dish, its description or its category. */
export function searchMenu(categories: Category[], query: string): Category[] {
  const words = normalise(query).split(' ').filter(Boolean)
  // Something was typed, but nothing we can match on, like "???".
  if (words.length === 0) return query.trim() ? [] : categories
  return categories.flatMap((cat) => {
    const menuItems = cat.menuItems.filter((item) => {
      const extras = `${item.vegetarian ? 'veg vegetarian' : ''} ${item.spiceLevel >= 2 ? 'spicy hot' : ''}`
      const haystack = normalise(`${item.name} ${cat.name} ${item.description ?? ''} ${extras}`)
      return words.every((w) => haystack.includes(w))
    })
    return menuItems.length ? [{ ...cat, menuItems }] : []
  })
}
