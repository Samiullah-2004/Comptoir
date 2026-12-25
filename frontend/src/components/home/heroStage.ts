import { useSyncExternalStore } from 'react'
import type { SignatureDish } from '../../config/brand'
import { foodImage, wideImage } from '../../lib/image'

/** Food beside the words. Otherwise it sits above them. Same as the `side` variant in index.css. */
export const SIDE_BY_SIDE = '(min-width: 540px) and (orientation: landscape)'

/** On phones only the food end of the photo is fetched, so it arrives sooner and sharper. index.html preloads the first one. */
export function stagePhoto(dish: Pick<SignatureDish, 'image'>, side: boolean) {
  return side ? wideImage(dish.image, 1600) : foodImage(dish.image, 900)
}

/** Resolves once a photo can be painted, or after a while anyway: a slow photo must not hold up the page. */
export function photoReady(src: string) {
  const img = new Image()
  img.src = src
  return Promise.race([img.decode().catch(() => {}), new Promise<void>((done) => setTimeout(done, 2500))])
}

function onVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

/** False while the tab is in the background. */
export const usePageVisible = () => useSyncExternalStore(onVisibility, () => document.visibilityState === 'visible')
