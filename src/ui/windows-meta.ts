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

/** Topology wallpaper: faint routers and links over a deep harbour blue (zero external assets). */
const TOPOLOGY_SVG = encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="160" viewBox="0 0 220 160">' +
    '<g stroke="#7fb3d5" stroke-opacity="0.07" stroke-width="1" fill="none">' +
    '<path d="M30 40L110 28L190 60M110 28L96 112L30 40M96 112L190 60M96 112L150 150M30 40L-10 100M190 60L230 40"/></g>' +
    '<g fill="#9cc7e4" fill-opacity="0.14"><circle cx="30" cy="40" r="3"/><circle cx="110" cy="28" r="2.4"/>' +
    '<circle cx="190" cy="60" r="3"/><circle cx="96" cy="112" r="3.4"/><circle cx="150" cy="150" r="2.2"/></g></svg>',
)

export const WINDOWS_WALLPAPER_STYLE: CSSProperties = {
  backgroundColor: '#13283c',
  backgroundImage: [
    'radial-gradient(70% 60% at 78% 22%, rgba(240, 178, 74, 0.13) 0%, rgba(240, 178, 74, 0) 70%)',
    `url("data:image/svg+xml,${TOPOLOGY_SVG}")`,
    'linear-gradient(160deg, #1b3a52 0%, #13283c 55%, #0d1c2b 100%)',
  ].join(', '),
}
