/** In the hand of the set in components/icons.tsx. */
export function SendIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}>
      <path d="M12 19V5M5.500 11.500L12 5l6.500 6.500" />
    </svg>
  )
}

/** The pizza he tosses, seen from above. */
export function PizzaIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={className}>
      <circle cx="20" cy="20" r="18.500" fill="#E09A45" stroke="#3A0A18" strokeWidth="1.500" />
      <circle cx="20" cy="20" r="13.500" fill="#FFCF5C" />
      {[[15, 14], [25.500, 15.500], [20.500, 22], [13.500, 24.500], [26, 26.500]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.200" fill="#CB3522" />)}
      {[[20, 13.500, 20], [17, 28, -30], [28, 21, 60]].map(([x, y, a]) => <ellipse key={x} cx={x} cy={y} rx="2.300" ry="1.100" fill="#4F8A3A" transform={`rotate(${a} ${x} ${y})`} />)}
    </svg>
  )
}
