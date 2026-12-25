/** Three lines that cross into an X while the menu is open. */
export default function MenuToggleIcon({ open }: { open: boolean }) {
  const line = 'absolute left-0 top-1/2 -mt-px h-0.5 w-full rounded-full bg-current transition-transform duration-300 ease-out-expo'
  return (
    <span aria-hidden className="relative block h-5 w-5">
      <span className={`${line} ${open ? 'rotate-45' : '-translate-y-[6px]'}`} />
      <span className={`${line} ${open ? 'scale-x-0' : ''}`} />
      <span className={`${line} ${open ? '-rotate-45' : 'translate-y-[6px]'}`} />
    </span>
  )
}
