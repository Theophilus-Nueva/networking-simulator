export const CABLE_LENGTH = 21.6
/** Nodes per unit of cable length: 48 nodes on the default 2 m cable. */
const NODES_PER_UNIT = 47 / CABLE_LENGTH
/** How many nodes a cable of this length simulates: the same spacing on every cable. */
export const nodeCount = (length: number) => Math.max(8, Math.round(length * NODES_PER_UNIT) + 1)
/** Node count of the default-length cable. */
export const NODES = nodeCount(CABLE_LENGTH)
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
