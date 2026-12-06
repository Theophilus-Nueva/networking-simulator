export type TrafficKind = 'icmp-req' | 'icmp-rep' | 'icmp-fail' | 'tracert' | 'capwap'

export interface TrafficEvent {
  kind: TrafficKind
  fromDeviceId: string
  targetIp?: string
  toDeviceId?: string
  roundTrip?: boolean
  delay?: number
}

type TrafficListener = (event: TrafficEvent) => void

const listeners = new Set<TrafficListener>()

/** Registers a listener for simulated packet traffic (ICMP, tracert, CAPWAP). */
export function onTraffic(fn: TrafficListener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Broadcasts a network packet event to any attached 3D visualizers. */
export function emitTraffic(event: TrafficEvent): void {
  for (const fn of listeners) fn(event)
}
