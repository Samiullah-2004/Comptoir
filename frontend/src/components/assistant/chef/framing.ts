/**
 * Where he stands inside his canvas. Shared by the live drawing and the still
 * pictures, so one can take the place of the other without a jump. No three.js
 * here: the page needs these numbers long before it needs that.
 */

/** Canvas size in his own units, of which he is about 3.3 tall. */
export const VIEW = { width: 4.2, height: 5 }
export const CAMERA = { y: 2.7, z: 17, lookAt: 2.15 }
/** The counter top he leans on while the chat is open. */
export const COUNTER_Y = 0.8

const tilt = Math.atan2(CAMERA.y - CAMERA.lookAt, CAMERA.z)
const distance = Math.hypot(CAMERA.y - CAMERA.lookAt, CAMERA.z)
export const FOV = (2 * Math.atan(VIEW.height / 2 / distance) * 180) / Math.PI

/** How far above the canvas's bottom edge a height appears, as a share of the canvas. */
function above(y: number) {
  const angle = Math.atan2(y - CAMERA.y, CAMERA.z) + tilt
  return 0.5 + (Math.tan(angle) * distance) / VIEW.height
}
export const FEET = above(0)
export const COUNTER = above(COUNTER_Y)
