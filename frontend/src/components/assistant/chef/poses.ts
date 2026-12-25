/** Everything about him that can move. Hands are where the wrists should be. */
export interface Pose {
  rx: number; ry: number; rz: number
  lx: number; ly: number; lz: number
  /** 0 follows the arm, 1 hangs over the edge of the counter. */
  rDrape: number; lDrape: number
  yaw: number; pitch: number; roll: number
  lean: number; twist: number
  brow: number; browTilt: number
  mouth: number
  smile: number
  pizza: number
}

export type PoseKey = keyof Pose

/** On his own feet in the corner, serving. Also the still picture. */
export const STANDING: Pose = {
  rx: -0.74, ry: 0.68, rz: 0.2,
  lx: 0.68, ly: 0.93, lz: 0.4,
  rDrape: 0, lDrape: 0,
  yaw: -0.12, pitch: 0.02, roll: 0.05,
  lean: 0, twist: -0.05,
  brow: 0, browTilt: 0, mouth: 1, smile: 0, pizza: 1,
}

/** Behind the counter with both hands on it, all ears. */
export const LEANING: Pose = {
  ...STANDING,
  rx: -0.56, ry: 0.87, rz: 0.5,
  lx: 0.56, ly: 0.87, lz: 0.5,
  rDrape: 1, lDrape: 1,
  yaw: 0, pitch: 0.1, roll: -0.08,
  lean: 0, twist: 0, brow: 0.5, browTilt: 0.12, pizza: 0,
}

export const WAVE: Partial<Pose> = { rx: -1.02, ry: 1.4, rz: 0.24, rDrape: 0, roll: 0.13, brow: 0.8, mouth: 1.35, lean: 0.03 }
export const CHEER: Partial<Pose> = { rx: -0.98, ry: 1.42, rz: 0.26, rDrape: 0, brow: 1, mouth: 1.7, smile: 1, pitch: -0.08 }
/** Only with free hands: the pizza needs his left one. */
export const CHEER_BOTH: Partial<Pose> = { ...CHEER, lx: 0.98, ly: 1.42, lz: 0.26, lDrape: 0 }
export const TOSS: Partial<Pose> = { lx: 0.86, ly: 1.12, lz: 0.4, lDrape: 0, pizza: 1, brow: 0.9, browTilt: 0, mouth: 0.55, roll: 0.06, yaw: 0.3 }
export const TALK: Partial<Pose> = { brow: 0.7, roll: 0.03 }
