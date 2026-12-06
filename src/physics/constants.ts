export const NODES = 32
export const CABLE_LENGTH = 21.6
export const SEGMENT_LEN = CABLE_LENGTH / (NODES - 1)

export type CableLengthKey = 'short' | 'default' | 'long'
export const CABLE_LENGTHS: Record<CableLengthKey, { label: string; shortLabel: string; length: number; title: string }> = {
  short: { label: 'Short', shortLabel: 'S', length: 6.0, title: 'Short (0.6m) — server rack patch cord' },
  default: { label: 'Default', shortLabel: 'M', length: CABLE_LENGTH, title: 'Default (2m) — standard workbench cable' },
  long: { label: 'Long', shortLabel: 'L', length: 42.0, title: 'Long (4m) — extra-long rack-to-bench run' },
}
export const CABLE_RADIUS = 0.044
export const PLUG_RADIUS = 0.092
export const GRAVITY = -18.5
export const CONSTRAINT_ITERS = 14
export const FIXED_DT = 1 / 120
export const MAX_STEPS_PER_FRAME = 6
export const MAX_CABLES = 8
export const DESK_WIDTH = 38
export const DESK_DEPTH = 15
