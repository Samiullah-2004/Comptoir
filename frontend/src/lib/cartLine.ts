/** The same dish with a different note is its own line in the cart. */
export const lineIdFor = (menuItemId: string, note = '') => (note.trim() ? `${menuItemId}|${note.trim().toLowerCase()}` : menuItemId)
