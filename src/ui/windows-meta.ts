import type { CSSProperties } from 'react'
import type { LaptopApp } from '../store/ui'

export type DesktopAppId = Exclude<LaptopApp, 'desktop'>

export interface AppMeta {
  id: DesktopAppId
  label: string
  shortLabel: string
  windowTitle: string
  dark: boolean
}

export const APP_META: Record<DesktopAppId, AppMeta> = {
  wifi: {
    id: 'wifi',
    label: 'Wi-Fi',
    shortLabel: 'Wi-Fi',
    windowTitle: 'Settings — Wi-Fi',
    dark: false,
  },
  terminal: {
    id: 'terminal',
    label: 'Terminal',
    shortLabel: 'Terminal',
    windowTitle: 'Terminal — Serial Console',
    dark: true,
  },
  cmd: {
    id: 'cmd',
    label: 'Command Prompt',
    shortLabel: 'CMD',
    windowTitle: 'Command Prompt — C:\\',
    dark: true,
  },
  browser: {
    id: 'browser',
    label: 'Browser',
    shortLabel: 'Browser',
    windowTitle: 'Edge Browser — WLC Management',
    dark: false,
  },
  network: {
    id: 'network',
    label: 'Network Info',
    shortLabel: 'Network',
    windowTitle: 'Settings — Network & Internet',
    dark: false,
  },
}

/** Windows 11 Bloom-inspired layered radial gradient wallpaper (zero external assets). */
export const WINDOWS_WALLPAPER_STYLE: CSSProperties = {
  backgroundColor: '#0b1936',
  backgroundImage: [
    'radial-gradient(65% 58% at 54% 48%, rgba(56, 189, 248, 0.56) 0%, rgba(37, 99, 235, 0.36) 38%, rgba(15, 23, 42, 0) 72%)',
    'radial-gradient(50% 45% at 38% 60%, rgba(14, 165, 233, 0.48) 0%, rgba(29, 78, 216, 0.25) 45%, rgba(15, 23, 42, 0) 76%)',
    'radial-gradient(45% 42% at 68% 40%, rgba(129, 140, 248, 0.38) 0%, rgba(30, 58, 138, 0.18) 50%, rgba(11, 25, 54, 0) 78%)',
    'linear-gradient(155deg, #061024 0%, #0d2654 48%, #09152e 100%)',
  ].join(', '),
}
