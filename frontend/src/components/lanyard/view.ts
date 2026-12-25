/** The 3D camera's field of view, so flat layers can line up with the scene. */
const HALF = Math.tan((10 * Math.PI) / 180)

/** Height of what the camera sees, in scene units. */
export const viewHeight = (distance: number) => 2 * distance * HALF
