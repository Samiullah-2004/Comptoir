import { useState, type Ref } from 'react'
import { crustOf, discFor, optimizedImage, photoWidth } from '../lib/image'

interface Props {
  url: string | null | undefined
  /** Empty string when the dish name is already written next to the photo. */
  alt: string
  /** Roughly how wide it is shown, in CSS px. */
  size: number
  className?: string
  /** 'square' is the photo as it was shot, on its black slate. 'disc' cuts a pizza out along its crust, for round frames. */
  shape?: 'square' | 'disc'
  /** Lets the pizza inside a square photo turn under the mouse. See useTilt. */
  turns?: boolean
  eager?: boolean
  imgClassName?: string
  ref?: Ref<HTMLDivElement>
}

/** Fills its parent's width. Always square. */
export default function DishPhoto({ url, alt, size, className = '', shape = 'square', turns, eager, imgClassName = '', ref }: Props) {
  const src = optimizedImage(url, photoWidth(size))
  const disc = shape === 'disc' ? discFor(url) : null
  const crust = turns ? crustOf(url) : null
  // Remembered by address, so a new photo gets a fresh try.
  const [failed, setFailed] = useState<string | null>(null)
  const broken = src !== null && failed === src
  const loading = eager ? 'eager' : 'lazy'

  if (disc && !broken) {
    return (
      <div ref={ref} className={`relative aspect-square w-full rounded-full overflow-hidden bg-(--color-slate) ${className}`}>
        <img
          src={src!} alt={alt} loading={loading} decoding={eager ? 'sync' : 'async'} draggable={false} onError={() => setFailed(src)}
          className={`absolute max-w-none select-none ${imgClassName}`} style={{ ...disc, aspectRatio: '1' }}
        />
      </div>
    )
  }
  return (
    <div ref={ref} className={`relative aspect-square w-full overflow-hidden bg-(--color-slate) ${disc ? 'rounded-full' : ''} ${className}`}>
      {src && !broken ? (
        <>
          <img
            src={src} alt={alt} loading={loading} decoding={eager ? 'sync' : 'async'} draggable={false} onError={() => setFailed(src)}
            className={`h-full w-full object-cover select-none ${imgClassName}`}
          />
          {/* The same photo once more, cut along the crust. It lies exactly on top until it turns. */}
          {crust && <img data-turns src={src} alt="" loading={loading} decoding="async" draggable={false} className={`absolute inset-0 hidden h-full w-full select-none [@media(hover:hover)]:block ${imgClassName}`} style={crust} />}
        </>
      ) : (
        <img src="/logo-mark.webp" alt={alt} className="absolute inset-0 m-auto w-1/3 opacity-60" />
      )}
    </div>
  )
}
