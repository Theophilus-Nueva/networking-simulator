import type { TrafficKind } from '../network/traffic'

let ctx: AudioContext | null = null
let noiseBuf: AudioBuffer | null = null
let noiseBufCtx: AudioContext | null = null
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

/** Deterministic 0.08 s mono noise buffer cached once per AudioContext for mechanical transient shaping. */
function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBufCtx === c) return noiseBuf
  const length = Math.max(1, Math.floor(c.sampleRate * 0.08))
  const buf = c.createBuffer(1, length, c.sampleRate)
  const data = buf.getChannelData(0)
  let seed = 1337
  for (let i = 0; i < length; i++) {
    seed = (seed * 16807) % 2147483647
    data[i] = (seed / 2147483647) * 2 - 1
  }
  noiseBuf = buf
  noiseBufCtx = c
  return buf
}

/** Runs an audio scheduler immediately when running, or right after resuming a suspended context. */
function withRunningAudio(fn: (c: AudioContext) => void): void {
  const c = getAudioContext()
  if (!c) return
  if (c.state === 'running') {
    fn(c)
    return
  }
  if (c.state === 'suspended') {
    void c.resume().then(() => {
      if (c.state === 'running') fn(c)
    }).catch(() => {})
  }
}

/** Unlocks the browser's Web Audio context during a user click gesture. */
export function unlockPacketAudio(): void {
  const c = getAudioContext()
  if (!c) return
  if (c.state === 'suspended') {
    void c.resume().catch(() => {})
  }
}

function scheduleTone(
  c: AudioContext,
  t0: number,
  type: OscillatorType,
  startHz: number,
  endHz: number,
  attackSec: number,
  durationSec: number,
  peakGain: number,
  stopMarginSec = 0.015,
) {
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(Math.max(40, startHz), t0)
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), t0 + durationSec)

  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(peakGain, t0 + attackSec)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec)

  osc.connect(gain)
  gain.connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + durationSec + stopMarginSec)
}

function scheduleNoise(
  c: AudioContext,
  t0: number,
  startHz: number,
  endHz: number | null,
  q: number,
  attackSec: number,
  durationSec: number,
  peakGain: number,
  stopMarginSec = 0.006,
) {
  const src = c.createBufferSource()
  src.buffer = getNoiseBuffer(c)
  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(startHz, t0)
  if (endHz !== null) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), t0 + durationSec)
  }

  const gain = c.createGain()
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(peakGain, t0 + attackSec)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec)

  src.connect(filter)
  filter.connect(gain)
  gain.connect(c.destination)
  src.start(t0)
  src.stop(t0 + durationSec + stopMarginSec)
}

function playTone(
  type: OscillatorType,
  startHz: number,
  endHz: number,
  durationSec: number,
  peakGain: number,
) {
  const nowMs = performance.now()
  if (nowMs - lastSoundAt < 45) return
  lastSoundAt = nowMs

  const c = getAudioContext()
  if (!c || c.state !== 'running') return

  try {
    scheduleTone(c, c.currentTime, type, startHz, endHz, 0.012, durationSec, peakGain)
  } catch {
    // Ignore transient audio scheduling failures in restricted environments
  }
}

/** Plays a crisp two-stage mechanical RJ45 latch click when a cable plug seats into a port. */
export function playCablePlug(): void {
  withRunningAudio((c) => {
    try {
      const t0 = c.currentTime
      // Stage 1: connector housing seating thump
      scheduleTone(c, t0, 'triangle', 290, 115, 0.002, 0.026, 0.36, 0.006)
      scheduleNoise(c, t0, 1600, null, 1.8, 0.002, 0.018, 0.24)

      // Stage 2: crisp retention tab latch click
      const t1 = t0 + 0.018
      scheduleNoise(c, t1, 3400, null, 2.4, 0.0015, 0.018, 0.56)
      scheduleTone(c, t1, 'triangle', 2450, 960, 0.0015, 0.015, 0.42, 0.007)
    } catch {
      // Ignore transient audio scheduling failures in restricted environments
    }
  })
}

/** Plays a smoother, rounder release click when plucking a seated cable plug out of a port. */
export function playCableUnplug(): void {
  withRunningAudio((c) => {
    try {
      const t0 = c.currentTime
      scheduleTone(c, t0, 'sine', 540, 210, 0.0045, 0.048, 0.38, 0.007)
      scheduleTone(c, t0, 'sine', 1120, 620, 0.0035, 0.024, 0.15, 0.006)
      scheduleNoise(c, t0, 1150, 640, 1.2, 0.004, 0.042, 0.22)
    } catch {
      // Ignore transient audio scheduling failures in restricted environments
    }
  })
}

const SEND_PRESETS: Record<TrafficKind, [OscillatorType, number, number, number, number]> = {
  'icmp-req': ['sine', 660, 790, 0.12, 0.48],
  'icmp-rep': ['sine', 880, 1046, 0.135, 0.48],
  'icmp-fail': ['triangle', 260, 170, 0.17, 0.52],
  tracert: ['sine', 520, 920, 0.11, 0.42],
  capwap: ['sine', 740, 830, 0.10, 0.38],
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
    playTone('sine', 480, 540, 0.05, 0.26)
    return
  }
  if (kind === 'icmp-fail') {
    playTone('triangle', 190, 140, 0.14, 0.46)
    return
  }
  playTone('sine', 1175, 1320, 0.11, 0.44)
}
