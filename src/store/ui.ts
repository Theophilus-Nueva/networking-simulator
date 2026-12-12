import { create } from 'zustand'
import type { DeviceKind } from '../network/types'
import type { CableLengthKey } from '../physics/constants'
import type { CableColor } from '../scene/cable-view'

export interface Rect { left: number; top: number; width: number; height: number; fontSize: number }

/** Program on the PC's screen: desktop, serial terminal, command prompt, WLC web browser, or network info. */
export type PcApp = 'desktop' | 'terminal' | 'cmd' | 'browser' | 'network'
/** Program on the laptop's screen: desktop, Wi-Fi manager, serial terminal, command prompt, WLC web browser, or network info. */
export type LaptopApp = 'desktop' | 'wifi' | 'terminal' | 'cmd' | 'browser' | 'network'
export type FocusDevice = string
export type PortFocusDevice = string
export type ContextMenuState =
  | { kind: 'device'; deviceId: string; x: number; y: number }
  | { kind: 'cable'; cableId: string; x: number; y: number }

interface UiState {
  status: 'loading' | 'ready' | 'unsupported'
  color: Exclude<CableColor, 'console'>
  cableLength: CableLengthKey
  cableCount: number
  toast: { id: number; text: string } | null
  /** Active floating device context menu on the workbench. */
  contextMenu: ContextMenuState | null
  /** Device ID opened in the direct CLI modal, when launched from context menu. */
  directCliDevice: string | null
  /** Camera is at, or heading to, a device screen. */
  consoleOpen: boolean
  focusDevice: FocusDevice
  /** Camera is zoomed into the front ports of a switch, router, WLC, or AP. */
  zoomedDevice: PortFocusDevice | null
  /** Equipment cabinet camera view is active. */
  cabinetOpen: boolean
  /** 19" Server Rack inspection view is active. */
  rackOpen: boolean
  /** Highlighted target U-slot in the 19" Server Rack (0-based, 0 = 1U). */
  selectedRackSlot: number | null
  /** Device bay currently hovered on the 3D cabinet shelves. */
  hoveredCabinetKind: DeviceKind | null
  /** Bumped whenever devices are added or removed from the workbench. */
  devicesRev: number
  app: PcApp
  laptopApp: LaptopApp
  /** Where the screen overlay sits, once the camera has arrived. */
  consoleRect: Rect | null
  /** True while the camera glides between monitor zoom levels: the desktop hides but stays mounted. */
  consoleZooming: boolean
  /** The monitor is in its zoomed-in state (the desktop's pointers grow with it). */
  consoleZoomed: boolean
  /** Asks the laptop's Network settings to show its Wi-Fi page next (consumed when it does). */
  networkPageRequest: 'wifi' | null
  /** Bumped whenever terminal content changes. */
  terminalRev: number
  /** Bumped whenever wireless state changes. */
  wifiRev: number
  wifiConnected: boolean
  /** Two-click Simple PDU (Mail icon) ping tool state. */
  pduMode: boolean
  pduSource: string | null
  /** Active click-to-place device type chosen from the hotbar. */
  placementKind: DeviceKind | null
}

export const useUi = create<UiState>(() => ({
  status: 'loading',
  color: 'gray',
  cableLength: 'default',
  cableCount: 2,
  toast: null,
  contextMenu: null,
  directCliDevice: null,
  consoleOpen: false,
  focusDevice: 'pc',
  zoomedDevice: null,
  cabinetOpen: false,
  rackOpen: false,
  selectedRackSlot: null,
  hoveredCabinetKind: null,
  devicesRev: 0,
  app: 'desktop',
  laptopApp: 'desktop',
  consoleRect: null,
  consoleZooming: false,
  consoleZoomed: false,
  networkPageRequest: null,
  terminalRev: 0,
  wifiRev: 0,
  wifiConnected: false,
  pduMode: false,
  pduSource: null,
  placementKind: null,
}))

let toastId = 0
export const showToast = (text: string) => useUi.setState({ toast: { id: ++toastId, text } })

/**
 * Per-frame screen rect of the monitor while the camera glides between zoom levels. The desktop overlay
 * listens and scales its already-rendered layer with a CSS transform (compositor only, no React re-render
 * or re-layout), then lays out once at the final size when consoleRect updates.
 */
export const consoleZoomFrame: { listener: ((r: Rect) => void) | null } = { listener: null }
