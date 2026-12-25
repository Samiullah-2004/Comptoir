import type { ReactNode, SVGProps } from 'react'

/** One drawn set: 24px grid, round 2px strokes, to match the logo's heavy outline. */
function make(children: ReactNode) {
  return function Icon({ className = '', ...props }: SVGProps<SVGSVGElement>) {
    // A colour class alone must not cost the icon its size.
    const size = /(^|\s)(h|w|size)-/.test(className) ? '' : 'h-5 w-5'
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${size} ${className}`} {...props}>
        {children}
      </svg>
    )
  }
}

export const XIcon = make(<path d="M6 6l12 12M18 6L6 18" />)
export const PlusIcon = make(<path d="M12 5v14M5 12h14" />)
export const MinusIcon = make(<path d="M5 12h14" />)
export const CheckIcon = make(<path d="M5 12.5l4.5 4.5L19 7.5" />)
export const AlertIcon = make(<><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" /></>)
export const BagIcon = make(<><path d="M5 8h14l-1 12H6L5 8z" /><path d="M9 11V7a3 3 0 016 0v4" /></>)
export const SearchIcon = make(<><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.3-4.3" /></>)
export const SunIcon = make(<><circle cx="12" cy="12" r="4" /><path d="M12 3v1.5M12 19.5V21M4.9 4.9L6 6M18 18l1.1 1.1M3 12h1.5M19.5 12H21M4.9 19.1L6 18M18 6l1.1-1.1" /></>)
export const MoonIcon = make(<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z" />)
export const MenuIcon = make(<path d="M4 7h16M4 12h16M4 17h16" />)
export const UserIcon = make(<><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1-4 4-6 7.5-6s6.500 2 7.500 6" /></>)
export const ClockIcon = make(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>)
export const PinIcon = make(<><path d="M12 21s-7-6.200-7-11.500a7 7 0 0114 0C19 14.800 12 21 12 21z" /><circle cx="12" cy="9.500" r="2.500" /></>)
export const PhoneIcon = make(<path d="M6 3h3l2 5-2.500 1.500a11 11 0 006 6L16 13l5 2v3a3 3 0 01-3 3A15 15 0 013 6a3 3 0 013-3z" />)
export const ScooterIcon = make(<><circle cx="6" cy="17.500" r="2.500" /><circle cx="18" cy="17.500" r="2.500" /><path d="M8.500 17.500h7L14 7h-3M15 11c3 0 5 2 5.500 4.500M3.500 14c0-2 1.500-3 3.500-3h3.500" /></>)
export const StoreIcon = make(<><path d="M4 10v10h16V10M3 10l2-6h14l2 6" /><path d="M3 10a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M10 20v-5h4v5" /></>)
export const CardIcon = make(<><rect x="3" y="5.500" width="18" height="13" rx="2.500" /><path d="M3 10h18M7 15h3" /></>)
export const CashIcon = make(<><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.500" /><path d="M6.500 9.500v.01M17.500 14.500v.01" /></>)
export const NoteIcon = make(<><path d="M5 4h14v11l-5 5H5V4z" /><path d="M14 20v-5h5M9 9h6M9 13h3" /></>)
export const ChiliIcon = make(<><path d="M15 8c1 6-3 11-10.500 12 4-2 6-5 6-9.500C10.500 8 12.500 6.500 15 8z" /><path d="M14.500 7.500C15 5.500 16 4 18.500 4" /></>)
export const LeafIcon = make(<><path d="M5 19c0-9 5-14 15-14 0 10-5 15-13 13" /><path d="M5 20c2-5 5-8 9-10" /></>)
export const RepeatIcon = make(<><path d="M4 11a6 6 0 016-6h9M16 2l3 3-3 3" /><path d="M20 13a6 6 0 01-6 6H5M8 22l-3-3 3-3" /></>)
export const BellIcon = make(<><path d="M6 16V11a6 6 0 0112 0v5l1.500 2h-15L6 16z" /><path d="M10 21h4" /></>)
export const BellOffIcon = make(<><path d="M6 16V11c0-1 .200-1.900.600-2.700M9 5.800A6 6 0 0118 11v3M4.500 18H16M10 21h4M4 4l16 16" /></>)
export const ChartIcon = make(<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />)
export const DotsIcon = make(<path d="M12 5.500v.01M12 12v.01M12 18.500v.01" strokeWidth={3} />)
export const TrashIcon = make(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />)
export const PencilIcon = make(<path d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3" />)
export const CameraIcon = make(<><path d="M3 8h4l2-3h6l2 3h4v11H3V8z" /><circle cx="12" cy="13" r="3.500" /></>)
export const ChevronIcon = make(<path d="M9 5l7 7-7 7" />)
export const ReceiptIcon = make(<path d="M6 3l2 1.500L10 3l2 1.500L14 3l2 1.500L18 3v18l-2-1.500L14 21l-2-1.500L10 21l-2-1.500L6 21V3zM9 9h6M9 13h6" />)
