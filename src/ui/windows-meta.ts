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
    windowTitle: 'Web Browser',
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

/** Light-mode wallpaper: soft grey on the right fading to white by the middle, with a faint grey at the left edge. */
export const WINDOWS_WALLPAPER_STYLE: CSSProperties = {
  backgroundColor: '#ffffff',
  backgroundImage: 'linear-gradient(270deg, #c2c2c2 0%, #e2e2e2 28%, #ffffff 52%, #ececec 80%, #d8d8d8 100%)',
}
