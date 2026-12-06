import type { TrafficKind } from '../network/traffic'
import { useUi } from '../store/ui'

let ctx: AudioContext | null = null
let lastSoundAt = 0

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    try {
      const Ctor =
        window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      ctx = new Ctor()
    } catch {
      return null
    }
  }
  return ctx
}

/** Unlocks the browser's Web Audio context during a user click gesture. */
export function unlockPacketAudio(): void {
  const c = getAudioContext()
  if (!c) return
  if (c.state === 'suspended') {
    void c.resume().catch(() => {})
  }
}

function playTone(
  type: OscillatorType,
  startHz: number,
  endHz: number,
  durationSec: number,
  peakGain: number,
) {
  if (!useUi.getState().soundEnabled) return
  const nowMs = performance.now()
  if (nowMs - lastSoundAt < 45) return
  lastSoundAt = nowMs

  const c = getAudioContext()
  if (!c || c.state !== 'running') return

  try {
    const t0 = c.currentTime
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(Math.max(40, startHz), t0)
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), t0 + durationSec)

    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(peakGain, t0 + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec)

    osc.connect(gain)
    gain.connect(c.destination)
    osc.start(t0)
    osc.stop(t0 + durationSec + 0.015)
  } catch {
    // Ignore transient audio scheduling failures in restricted environments
  }
}

const SEND_PRESETS: Record<TrafficKind, [OscillatorType, number, number, number, number]> = {
  'icmp-req': ['sine', 660, 790, 0.095, 0.065],
  'icmp-rep': ['sine', 880, 1046, 0.11, 0.065],
  'icmp-fail': ['triangle', 260, 170, 0.14, 0.065],
  tracert: ['sine', 520, 920, 0.09, 0.06],
  capwap: ['sine', 740, 830, 0.085, 0.055],
}

/** Plays a soft synthesized blip when a packet bead launches along a hop. */
export function playPacketSend(kind: TrafficKind, hopIndex: number): void {
  const [type, f0, f1, dur, gain] = SEND_PRESETS[kind]
  const stepPitch = 1 + Math.min(hopIndex, 4) * 0.08
  playTone(type, f0 * stepPitch, f1 * stepPitch, dur, gain)
}

/** Plays a gentle switch relay tick on intermediate hops or a soft arrival chime/thud on the final hop. */
export function playPacketArrive(kind: TrafficKind, isFinalHop: boolean): void {
  if (!isFinalHop) {
    playTone('sine', 480, 540, 0.035, 0.028)
    return
  }
  if (kind === 'icmp-fail') {
    playTone('triangle', 190, 140, 0.11, 0.05)
    return
  }
  playTone('sine', 1175, 1320, 0.085, 0.05)
}
