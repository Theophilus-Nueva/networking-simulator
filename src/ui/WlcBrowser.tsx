import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AppIcon } from './WindowsDesktop'
import { session } from '../lab'
import { canReachWlc, hostInfo, laptopLinkUp, pcLinkUp } from '../network/reach'
import { findPort, isPortLinkUp } from '../network/topology'
import type { WifiSecurity, WlcWlan } from '../network/types'
import {
  activeLaptopAssociation, createWlcWlan, deleteWlcWlan, disconnectLaptopWifi, setApRadio, updateWlcWlan,
} from '../network/wireless'
import { type FocusDevice, showToast, useUi } from '../store/ui'

type WlcTab = 'wlans' | 'aps' | 'clients'

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex h-[1.45em] w-[2.55em] shrink-0 items-center rounded-full p-[0.16em] transition-colors cursor-pointer ${
        checked ? 'bg-sky-500' : 'bg-slate-300'
      }`}
    >
      <span
        className={`h-[1.12em] w-[1.12em] rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-[1.1em]' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

/** Simulated web browser showing the WLC's management HTTPS UI (gated on real network reachability). */
const MAX_TABS = 3

/** The browser: up to three tabs, each keeping its own page while the others are open. */
export function WlcBrowser({
  device,
  tabSlot,
  onStripPointerDown,
  onStripDoubleClick,
}: {
  device: FocusDevice
  tabSlot?: HTMLElement | null
  /** The strip sits in the window's title bar, but React events from a portal don't reach it: grabbing a tab or the
   *  empty strip moves the window through these instead. */
  onStripPointerDown?: (e: React.PointerEvent<HTMLElement>) => void
  onStripDoubleClick?: () => void
}) {
  const [tabs, setTabs] = useState<{ id: number; title: string }[]>([{ id: 1, title: 'New Tab' }])
  const [activeTab, setActiveTab] = useState(1)
  const [nextId, setNextId] = useState(2)

  const addTab = () => {
    if (tabs.length >= MAX_TABS) return
    setTabs((t) => [...t, { id: nextId, title: 'New Tab' }])
    setActiveTab(nextId)
    setNextId((n) => n + 1)
  }
  const closeTab = (id: number) => {
    if (tabs.length === 1) {
      // Closing the last tab leaves a fresh one, rather than an empty browser.
      setTabs([{ id: nextId, title: 'New Tab' }])
      setActiveTab(nextId)
      setNextId((n) => n + 1)
      return
    }
    const idx = tabs.findIndex((t) => t.id === id)
    const rest = tabs.filter((t) => t.id !== id)
    setTabs(rest)
    if (activeTab === id) setActiveTab(rest[Math.min(idx, rest.length - 1)].id)
  }
  const setTitle = (id: number, title: string) =>
    setTabs((t) => (t.find((x) => x.id === id)?.title === title ? t : t.map((x) => (x.id === id ? { ...x, title } : x))))

  const strip = (
      <div
        role="tablist"
        aria-label="Browser tabs"
        onPointerDown={(e) => {
          if (!(e.target as HTMLElement).closest('button')) onStripPointerDown?.(e)
        }}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest('button')) onStripDoubleClick?.()
        }}
        className={`flex items-end gap-[0.2em] min-w-0 ${tabSlot ? 'h-full' : 'shrink-0 bg-[#dfe5eb] px-[0.5em] pt-[0.35em]'}`}>
        {tabs.map((t) => {
          const on = t.id === activeTab
          return (
            <div
              key={t.id}
              role="tab"
              aria-selected={on}
              onPointerDown={() => setActiveTab(t.id)}
              className={`group flex items-center gap-[0.4em] w-[11em] min-w-0 pl-[0.7em] pr-[0.3em] py-[0.32em] rounded-t-[0.4em] text-[0.78em] cursor-default transition-colors ${
                on ? 'bg-white text-slate-800' : 'text-slate-600 hover:bg-white/50'
              }`}
            >
              <span className="flex-1 min-w-0 truncate">{t.title}</span>
              <button
                type="button"
                aria-label={`Close tab ${t.title}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => closeTab(t.id)}
                className="w-[1.3em] h-[1.3em] grid place-items-center rounded-[0.25em] text-slate-500 hover:bg-slate-300/70 cursor-pointer shrink-0"
              >
                <svg viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.4" className="w-[0.6em] h-[0.6em]" aria-hidden="true">
                  <line x1="2.5" y1="2.5" x2="9.5" y2="9.5" />
                  <line x1="9.5" y1="2.5" x2="2.5" y2="9.5" />
                </svg>
              </button>
            </div>
          )
        })}
        {tabs.length < MAX_TABS && (
          <button
            type="button"
            aria-label="New tab"
            title="New tab"
            onClick={addTab}
            className="mb-[0.2em] ml-[0.1em] w-[1.6em] h-[1.6em] grid place-items-center rounded-[0.3em] text-slate-600 hover:bg-white/60 cursor-pointer"
          >
            <svg viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.4" className="w-[0.7em] h-[0.7em]" aria-hidden="true">
              <line x1="6" y1="2" x2="6" y2="10" />
              <line x1="2" y1="6" x2="10" y2="6" />
            </svg>
          </button>
        )}
      </div>
  )

  return (
    <div className="w-full flex-1 min-h-0 flex flex-col overflow-hidden select-none">
      {tabSlot ? createPortal(strip, tabSlot) : strip}
      {tabs.map((t) => (
        <div key={t.id} className={t.id === activeTab ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
          <BrowserTab device={device} onTitle={(title) => setTitle(t.id, title)} />
        </div>
      ))}
    </div>
  )
}

/** One browser tab: its own address bar, history-less page and controller session. */
function BrowserTab({ device, onTitle }: { device: FocusDevice; onTitle: (title: string) => void }) {
  useUi((s) => s.wifiRev)
  useUi((s) => s.terminalRev)
  useUi((s) => s.devicesRev)

  const lab = session.lab
  const wlcEntries = Object.entries(lab.wireless.wlcs)
  const [selectedWlcId, setSelectedWlcId] = useState('wlc')
  /** What is typed in the address bar, and the address last opened (null = blank new tab). */
  const [addr, setAddr] = useState('')
  const [visited, setVisited] = useState<string | null>(null)
  const [homeQuery, setHomeQuery] = useState('')
  /** A search typed on the homepage or in the address bar that isn't an address. */
  const [searched, setSearched] = useState<string | null>(null)
  const visitedHost = visited?.replace(/^https?:\/\//i, '').replace(/[/:].*$/, '') ?? null
  const visitedWlcId = visitedHost ? (wlcEntries.find(([, w]) => w.mgmtIp === visitedHost)?.[0] ?? null) : null
  const navigate = (raw: string) => {
    const text = raw.trim()
    if (!text) return
    // Words without a dot (or with spaces) are a search, not an address.
    if (/\s/.test(text) || !/[.:]/.test(text)) {
      setAddr(text)
      setVisited(null)
      setSearched(text)
      return
    }
    setSearched(null)
    const url = /^https?:\/\//i.test(text) ? text : `https://${text}`
    setAddr(url)
    setVisited(url)
    const host = url.replace(/^https?:\/\//i, '').replace(/[/:].*$/, '')
    const hit = wlcEntries.find(([, w]) => w.mgmtIp === host)
    if (hit) setSelectedWlcId(hit[0])
  }
  const activeWlcId = lab.wireless.wlcs[selectedWlcId] ? selectedWlcId : (wlcEntries[0]?.[0] ?? 'wlc')
  const wlc = lab.wireless.wlcs[activeWlcId] ?? lab.wireless.wlc
  const net = lab.network
  const host = hostInfo(lab, device)
  const isLaptop = lab.devices[device]?.kind === 'laptop' || device.startsWith('laptop')
  const reachable = visitedWlcId !== null && canReachWlc(lab, device, wlc.mgmtIp)
  const tabTitle = searched !== null ? searched : visited ? (visitedWlcId && reachable ? wlc.hostname : visitedHost ?? 'New Tab') : 'New Tab'
  useEffect(() => onTitle(tabTitle), [tabTitle]) // eslint-disable-line react-hooks/exhaustive-deps

  const joinedAps = Object.entries(net.apJoinedWlcId)
    .filter(([, owner]) => owner === activeWlcId)
    .map(([apId]) => ({ apId, ap: lab.wireless.aps[apId] }))
    .filter((a) => !!a.ap)
  const visibleAps = joinedAps.length
    ? joinedAps.map((a) => ({ ...a, joined: true }))
    : Object.entries(lab.wireless.aps).map(([apId, ap]) => ({ apId, ap, joined: net.apJoinedWlcId[apId] === activeWlcId }))

  const activeClients = Object.keys(lab.wireless.laptops)
    .map((lapId) => ({ lapId, lapHost: hostInfo(lab, lapId), state: lab.wireless.laptops[lapId], assoc: activeLaptopAssociation(lab, lapId) }))
    .filter((c): c is { lapId: string; lapHost: ReturnType<typeof hostInfo>; state: typeof c.state; assoc: NonNullable<ReturnType<typeof activeLaptopAssociation>> } =>
      !!c.assoc && c.assoc.wlcId === activeWlcId,
    )

  const [tab, setTab] = useState<WlcTab>('wlans')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editSsid, setEditSsid] = useState('')
  const [editSec, setEditSec] = useState<WifiSecurity>('Open')
  const [editPass, setEditPass] = useState('')
  const [editVlan, setEditVlan] = useState('1')
  const [editErr, setEditErr] = useState<string | null>(null)

  const [creating, setCreating] = useState(false)
  const [newSsid, setNewSsid] = useState('')
  const [newSec, setNewSec] = useState<WifiSecurity>('Open')
  const [newPass, setNewPass] = useState('')
  const [newVlan, setNewVlan] = useState('1')
  const [newErr, setNewErr] = useState<string | null>(null)

  const sync = () => session.notifyWirelessChanged()

  const beginEdit = (w: WlcWlan) => {
    if (editingId === w.id) {
      setEditingId(null)
      setEditErr(null)
      return
    }
    setCreating(false)
    setEditingId(w.id)
    setEditSsid(w.ssid)
    setEditSec(w.security)
    setEditPass(w.passphrase)
    setEditVlan(String(w.vlan))
    setEditErr(null)
  }

  const handleSaveEdit = (e: React.FormEvent, id: number) => {
    e.preventDefault()
    if (!editSsid.trim()) {
      setEditErr('SSID cannot be empty.')
      return
    }
    if (editSec === 'WPA2-Personal' && !editPass.trim()) {
      setEditErr('Enter a WPA2-Personal passphrase.')
      return
    }
    const vlan = Number(editVlan)
    if (!Number.isInteger(vlan) || vlan < 1 || vlan > 4094) {
      setEditErr('VLAN must be between 1 and 4094.')
      return
    }
    updateWlcWlan(lab, id, {
      ssid: editSsid.trim(),
      security: editSec,
      passphrase: editSec === 'Open' ? '' : editPass,
      vlan,
    }, activeWlcId)
    setEditingId(null)
    setEditErr(null)
    sync()
    showToast(`Updated WLAN ${id} on ${wlc.hostname}`)
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSsid.trim()) {
      setNewErr('SSID cannot be empty.')
      return
    }
    if (newSec === 'WPA2-Personal' && !newPass.trim()) {
      setNewErr('Enter a WPA2-Personal passphrase.')
      return
    }
    const vlan = Number(newVlan)
    if (!Number.isInteger(vlan) || vlan < 1 || vlan > 4094) {
      setNewErr('VLAN must be between 1 and 4094.')
      return
    }
    const res = createWlcWlan(lab, {
      profileName: newSsid.trim(),
      ssid: newSsid.trim(),
      security: newSec,
      passphrase: newSec === 'Open' ? '' : newPass,
      vlan,
    }, activeWlcId)
    if (!res.ok) {
      setNewErr(res.error)
      return
    }
    setCreating(false)
    setNewSsid('')
    setNewSec('Open')
    setNewPass('')
    setNewVlan('1')
    setNewErr(null)
    sync()
    showToast(`Created WLAN "${res.wlan.ssid}"`)
  }

  const apUplinkOf = (apId: string) => {
    const apEth = findPort(lab, apId, 'Eth0')
    return apEth?.peer && isPortLinkUp(lab, apEth)
      ? `${apEth.peer.deviceId.toUpperCase()} ${apEth.peer.portName}`
      : 'Not connected'
  }

  return (
    <div className="w-full flex-1 min-h-0 flex flex-col bg-[#f4f5f7] text-slate-900 font-sans select-none overflow-hidden">
      {/* Browser address bar */}
      <div className="shrink-0 bg-white border-b border-slate-200 px-[0.85em] py-[0.45em] flex items-center gap-[0.55em]">
        <button
          type="button"
          aria-label="Home"
          title="Home"
          onClick={() => {
            setVisited(null)
            setSearched(null)
            setAddr('')
            setHomeQuery('')
          }}
          className="w-[1.9em] h-[1.9em] grid place-items-center rounded-[0.45em] text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors shrink-0"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-[1.05em] h-[1.05em]" aria-hidden="true">
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V20h5v-6h4v6h5V9.5" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="Refresh"
          title="Refresh"
          onClick={() => {
            sync()
            if (visited) navigate(visited)
          }}
          className="w-[1.9em] h-[1.9em] grid place-items-center rounded-[0.45em] text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors shrink-0"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-[1em] h-[1em]" aria-hidden="true">
            <path d="M20 12a8 8 0 1 1-2.34-5.66" />
            <path d="M20 4v5h-5" />
          </svg>
        </button>
        <div className="flex-1 min-w-0 flex items-center gap-[0.45em] bg-slate-100 rounded-[0.5em] px-[0.65em] py-[0.28em] text-[0.84em]">
          {visited && (
            <span
              className={`w-[0.5em] h-[0.5em] rounded-full shrink-0 ${reachable ? 'bg-emerald-500' : 'bg-amber-400'}`}
              aria-hidden="true"
            />
          )}
          <form
            className="flex-1 min-w-0"
            onSubmit={(e) => {
              e.preventDefault()
              navigate(addr)
            }}
          >
            <input
              type="text"
              value={addr}
              onChange={(e) => setAddr(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Address bar"
              spellCheck={false}
              autoComplete="off"
              className="w-full bg-transparent font-mono text-slate-700 focus:outline-none select-text"
            />
          </form>
          {visited && (
            <span className="ml-auto text-[0.85em] text-slate-400 shrink-0">
              {reachable ? 'HTTPS' : 'Offline'}
            </span>
          )}
        </div>
      </div>

      {searched !== null ? (
        <div className="mac-scroll flex-1 min-h-0 overflow-y-auto bg-white px-[1.6em] py-[1.2em]">
          <div className="text-[0.8em] text-slate-400">Search results for</div>
          <div className="text-[1.05em] font-medium text-slate-800 truncate">{searched}</div>
          <p className="mt-[1em] text-[0.86em] text-slate-500">
            No results found. This lab has no internet connection; type a device&apos;s IP address to open its web page.
          </p>
        </div>
      ) : !visited ? (
        <div className="mac-scroll flex-1 min-h-0 overflow-y-auto bg-white flex flex-col items-center justify-center px-[1.5em] pb-[3em]">
          <div className="flex items-center gap-[0.45em] mb-[1.1em]">
            <AppIcon app="browser" className="w-[2.6em] h-[2.6em]" />
            <span className="text-[1.7em] font-semibold tracking-tight text-slate-800">Search</span>
          </div>
          <form
            className="w-full max-w-[26em]"
            onSubmit={(e) => {
              e.preventDefault()
              navigate(homeQuery)
            }}
          >
            <label className="flex items-center gap-[0.55em] rounded-full border border-slate-300 bg-white px-[1em] py-[0.55em] shadow-sm focus-within:border-sky-500 focus-within:shadow-md transition-shadow">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-[1em] h-[1em] text-slate-400 shrink-0" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="text"
                value={homeQuery}
                onChange={(e) => setHomeQuery(e.target.value)}
                aria-label="Search or type an address"
                spellCheck={false}
                autoComplete="off"
                className="flex-1 min-w-0 bg-transparent text-[0.9em] text-slate-800 focus:outline-none select-text"
              />
            </label>
          </form>
        </div>
      ) : !visitedWlcId ? (
        <div className="mac-scroll flex-1 min-h-0 overflow-y-auto p-[1.35em] flex flex-col justify-center">
          <div className="bg-white rounded-[0.85em] border border-slate-200/90 shadow-xs p-[1.25em]">
            <h2 className="font-semibold text-[1.1em] text-slate-900">This site can&apos;t be reached</h2>
            <p className="text-[0.86em] text-slate-500 mt-[0.2em]">
              <span className="font-mono text-slate-700">{visitedHost}</span> took too long to respond.
            </p>
          </div>
        </div>
      ) : !reachable ? (
        <div className="mac-scroll flex-1 min-h-0 overflow-y-auto p-[1.35em] flex flex-col justify-center">
          <div className="bg-white rounded-[0.85em] border border-slate-200/90 shadow-xs p-[1.25em] flex flex-col gap-[0.8em]">
            <div>
              <h2 className="font-semibold text-[1.1em] text-slate-900">This site can&apos;t be reached</h2>
              <p className="text-[0.86em] text-slate-500 mt-[0.2em]">
                <span className="font-mono text-slate-700">{wlc.mgmtIp}</span> is not reachable from {host.hostname}.
              </p>
            </div>
            <div className="rounded-[0.65em] bg-slate-50 border border-slate-200/70 p-[0.75em] flex flex-col gap-[0.4em] text-[0.82em]">
              <div className="font-medium text-slate-700">Connection checklist</div>
              <div className="flex items-center gap-[0.45em]">
                <span className={`w-[0.55em] h-[0.55em] rounded-full ${(!isLaptop ? pcLinkUp(lab, device) : laptopLinkUp(lab, device)) ? 'bg-emerald-500' : 'bg-rose-400'}`} />
                <span className="text-slate-600">
                  {!isLaptop
                    ? (pcLinkUp(lab, device) ? `${host.hostname} Ethernet link is up` : `Wire ${host.hostname} Eth0 into the Switch (or WLC)`)
                    : (laptopLinkUp(lab, device) ? `${host.hostname} connected to Wi-Fi` : `Connect ${host.hostname} to a WLAN in the Wi-Fi tab`)}
                </span>
              </div>
              <div className="flex items-center gap-[0.45em]">
                <span className={`w-[0.55em] h-[0.55em] rounded-full ${net.wlcConnectedIds[activeWlcId] ? 'bg-emerald-500' : 'bg-rose-400'}`} />
                <span className="text-slate-600">
                  {net.wlcConnectedIds[activeWlcId] ? `${wlc.hostname} Ethernet uplink is connected` : `Wire ${wlc.hostname} (G1-G4) into the Switch on VLAN 1`}
                </span>
              </div>
              <div className="flex items-center gap-[0.45em]">
                <span className={`w-[0.55em] h-[0.55em] rounded-full ${joinedAps.length ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                <span className="text-slate-600">
                  {joinedAps.length ? `${joinedAps[0].ap.name} joined ${wlc.hostname} via CAPWAP` : `Wire an AP into the Switch so it joins ${wlc.hostname}`}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* WLC Banner & Nav */}
          <div className="shrink-0 bg-sky-600 text-white px-[1em] py-[0.6em] flex items-center justify-between gap-[0.6em]">
            <div className="min-w-0">
              <div className="font-semibold text-[0.98em] leading-tight truncate">
                {wlc.hostname} · Wireless Controller
              </div>
              <div className="text-[0.76em] text-sky-100 truncate">
                {wlc.model} · Mgmt {wlc.mgmtIp}
              </div>
            </div>
            <div role="tablist" aria-label="WLC sections" className="flex items-center gap-[0.25em] shrink-0">
              {([
                ['wlans', `WLANs (${wlc.wlans.length})`],
                ['aps', `APs (${joinedAps.length})`],
                ['clients', `Clients (${activeClients.length})`],
              ] as [WlcTab, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`px-[0.65em] py-[0.28em] rounded-[0.45em] text-[0.78em] font-medium cursor-pointer transition-colors ${
                    tab === id ? 'bg-white text-sky-700 shadow-xs' : 'text-sky-100 hover:bg-sky-500/70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mac-scroll flex-1 min-h-0 overflow-y-auto p-[1em] flex flex-col gap-[0.75em]">
            {tab === 'wlans' && (
              <>
                <div className="flex items-center justify-between">
                  <div className="text-[0.82em] font-semibold uppercase tracking-wider text-slate-400">
                    Wireless LANs
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null)
                      setCreating((v) => !v)
                      setNewErr(null)
                    }}
                    className="px-[0.75em] py-[0.3em] rounded-[0.5em] bg-sky-600 hover:bg-sky-700 text-white text-[0.8em] font-medium cursor-pointer transition-colors"
                  >
                    {creating ? 'Cancel' : '+ New WLAN'}
                  </button>
                </div>

                {creating && (
                  <form
                    onSubmit={handleCreate}
                    className="bg-white rounded-[0.75em] border border-sky-200 shadow-xs p-[0.85em] flex flex-col gap-[0.6em] text-[0.84em]"
                  >
                    <div className="font-semibold text-slate-800">Create New WLAN</div>
                    <div className="grid grid-cols-2 gap-[0.55em]">
                      <label className="flex flex-col gap-[0.2em]">
                        <span className="text-[0.88em] text-slate-500">SSID</span>
                        <input
                          type="text"
                          aria-label="New WLAN SSID"
                          value={newSsid}
                          onChange={(e) => { setNewSsid(e.target.value); setNewErr(null) }}
                          placeholder="Corp-WiFi"
                          className="px-[0.6em] py-[0.35em] rounded-[0.45em] border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-sky-500"
                        />
                      </label>
                      <label className="flex flex-col gap-[0.2em]">
                        <span className="text-[0.88em] text-slate-500">VLAN ID</span>
                        <input
                          type="number"
                          aria-label="New WLAN VLAN"
                          min={1}
                          max={4094}
                          value={newVlan}
                          onChange={(e) => setNewVlan(e.target.value)}
                          className="px-[0.6em] py-[0.35em] rounded-[0.45em] border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-sky-500"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-[0.55em] items-end">
                      <div className="flex flex-col gap-[0.2em]">
                        <span className="text-[0.88em] text-slate-500">Security</span>
                        <div className="grid grid-cols-2 rounded-[0.45em] bg-slate-200/75 p-[0.16em]">
                          {(['Open', 'WPA2-Personal'] as WifiSecurity[]).map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              aria-pressed={newSec === sec}
                              onClick={() => { setNewSec(sec); setNewErr(null) }}
                              className={`py-[0.25em] rounded-[0.35em] text-[0.88em] font-medium cursor-pointer ${
                                newSec === sec ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                              }`}
                            >
                              {sec === 'Open' ? 'Open' : 'WPA2'}
                            </button>
                          ))}
                        </div>
                      </div>
                      {newSec === 'WPA2-Personal' && (
                        <label className="flex flex-col gap-[0.2em]">
                          <span className="text-[0.88em] text-slate-500">WPA2 passphrase</span>
                          <input
                            type="text"
                            aria-label="New WLAN passphrase"
                            value={newPass}
                            onChange={(e) => { setNewPass(e.target.value); setNewErr(null) }}
                            placeholder="Set password"
                            className="px-[0.6em] py-[0.35em] rounded-[0.45em] border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-sky-500"
                          />
                        </label>
                      )}
                    </div>
                    {newErr && <div role="alert" className="text-[0.88em] font-medium text-rose-600">{newErr}</div>}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-[0.9em] py-[0.36em] rounded-[0.5em] bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer"
                      >
                        Create WLAN
                      </button>
                    </div>
                  </form>
                )}

                <div className="bg-white rounded-[0.75em] border border-slate-200/90 shadow-xs overflow-hidden divide-y divide-slate-100">
                  {wlc.wlans.map((w) => {
                    const isEditing = editingId === w.id
                    return (
                      <div key={w.id} className="px-[0.9em] py-[0.7em] flex flex-col gap-[0.55em]">
                        <div className="flex items-center justify-between gap-[0.6em]">
                          <div className="min-w-0">
                            <div className="flex items-center gap-[0.45em]">
                              <span className="font-mono text-[0.76em] px-[0.4em] py-[0.08em] rounded bg-slate-100 text-slate-500">
                                #{w.id}
                              </span>
                              <span className="font-semibold text-[0.92em] text-slate-900 truncate">{w.ssid}</span>
                            </div>
                            <div className="text-[0.76em] text-slate-400 mt-[0.12em]">
                              {w.security === 'Open' ? 'Open (No password)' : w.passphrase ? 'WPA2-Personal' : 'WPA2 (No password set)'}
                              {' · '}VLAN {w.vlan} · {w.band} Ch {w.channel}
                            </div>
                          </div>
                          <div className="flex items-center gap-[0.5em] shrink-0">
                            <Toggle
                              checked={w.enabled}
                              label={`Enable WLAN ${w.ssid}`}
                              onChange={() => {
                                updateWlcWlan(lab, w.id, { enabled: !w.enabled }, activeWlcId)
                                sync()
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => beginEdit(w)}
                              className="px-[0.65em] py-[0.28em] rounded-[0.45em] bg-slate-100 hover:bg-slate-200 text-slate-700 text-[0.78em] font-medium cursor-pointer"
                            >
                              {isEditing ? 'Close' : 'Edit'}
                            </button>
                            {wlc.wlans.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  deleteWlcWlan(lab, w.id, activeWlcId)
                                  if (editingId === w.id) setEditingId(null)
                                  sync()
                                }}
                                className="px-[0.55em] py-[0.28em] rounded-[0.45em] bg-rose-50 hover:bg-rose-100 text-rose-600 text-[0.78em] font-medium cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditing && (
                          <form
                            onSubmit={(e) => handleSaveEdit(e, w.id)}
                            className="rounded-[0.6em] bg-slate-50 border border-slate-200/80 p-[0.75em] flex flex-col gap-[0.55em] text-[0.82em]"
                          >
                            <div className="grid grid-cols-2 gap-[0.55em]">
                              <label className="flex flex-col gap-[0.2em]">
                                <span className="text-[0.9em] text-slate-500">SSID</span>
                                <input
                                  type="text"
                                  aria-label="WLC WLAN SSID"
                                  value={editSsid}
                                  onChange={(e) => { setEditSsid(e.target.value); setEditErr(null) }}
                                  className="px-[0.6em] py-[0.34em] rounded-[0.45em] border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-sky-500"
                                />
                              </label>
                              <label className="flex flex-col gap-[0.2em]">
                                <span className="text-[0.9em] text-slate-500">VLAN ID</span>
                                <input
                                  type="number"
                                  aria-label="WLC WLAN VLAN"
                                  min={1}
                                  max={4094}
                                  value={editVlan}
                                  onChange={(e) => setEditVlan(e.target.value)}
                                  className="px-[0.6em] py-[0.34em] rounded-[0.45em] border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-sky-500"
                                />
                              </label>
                            </div>
                            <div className="grid grid-cols-2 gap-[0.55em] items-end">
                              <div className="flex flex-col gap-[0.2em]">
                                <span className="text-[0.9em] text-slate-500">Security</span>
                                <div role="group" aria-label="WLC WLAN security" className="grid grid-cols-2 rounded-[0.45em] bg-slate-200/75 p-[0.16em]">
                                  {(['Open', 'WPA2-Personal'] as WifiSecurity[]).map((sec) => (
                                    <button
                                      key={sec}
                                      type="button"
                                      aria-pressed={editSec === sec}
                                      onClick={() => { setEditSec(sec); setEditErr(null) }}
                                      className={`py-[0.24em] rounded-[0.35em] text-[0.9em] font-medium cursor-pointer ${
                                        editSec === sec ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                                      }`}
                                    >
                                      {sec === 'Open' ? 'Open' : 'WPA2'}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              {editSec === 'WPA2-Personal' && (
                                <label className="flex flex-col gap-[0.2em]">
                                  <span className="text-[0.9em] text-slate-500">WPA2 passphrase</span>
                                  <input
                                    type="text"
                                    aria-label="WLC WPA2 passphrase"
                                    value={editPass}
                                    onChange={(e) => { setEditPass(e.target.value); setEditErr(null) }}
                                    placeholder="Set Wi-Fi password"
                                    className="px-[0.6em] py-[0.34em] rounded-[0.45em] border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-sky-500"
                                  />
                                </label>
                              )}
                            </div>
                            {editErr && <div role="alert" className="text-[0.9em] font-medium text-rose-600">{editErr}</div>}
                            <div className="flex justify-end">
                              <button
                                type="submit"
                                className="px-[0.9em] py-[0.34em] rounded-[0.45em] bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer"
                              >
                                Save WLAN
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            )}

            {tab === 'aps' && (
              <div className="flex flex-col gap-[0.65em]">
                {visibleAps.map(({ apId, ap, joined }) => (
                  <div key={apId} className="bg-white rounded-[0.75em] border border-slate-200/90 shadow-xs p-[0.9em] flex flex-col gap-[0.7em]">
                    <div className="flex items-center justify-between gap-[0.6em]">
                      <div>
                        <div className="flex items-center gap-[0.45em]">
                          <span className="font-semibold text-[0.96em] text-slate-900">{ap.name}</span>
                          <span
                            className={`text-[0.74em] font-medium px-[0.55em] py-[0.12em] rounded-full ${
                              joined ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {joined ? 'CAPWAP Joined' : 'Not Joined'}
                          </span>
                        </div>
                        <div className="text-[0.78em] text-slate-400 mt-[0.1em]">
                          {ap.model} · IP {ap.ip} · MAC {ap.mac}
                        </div>
                      </div>
                      <div className="flex items-center gap-[0.45em]">
                        <span className="text-[0.78em] text-slate-500">Radio</span>
                        <Toggle
                          checked={ap.radioEnabled}
                          label={`${ap.name} wireless radio`}
                          onChange={() => {
                            setApRadio(lab, !ap.radioEnabled, apId)
                            sync()
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-[0.6em] pt-[0.5em] border-t border-slate-100 text-[0.8em]">
                      <div>
                        <div className="text-slate-400">Uplink Port</div>
                        <div className="font-mono text-slate-700">{apUplinkOf(apId)}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">Active WLANs</div>
                        <div className="font-mono text-slate-700">
                          {joined && ap.radioEnabled ? wlc.wlans.filter((w) => w.enabled).length : 0} broadcasting
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'clients' && (
              <div className="bg-white rounded-[0.75em] border border-slate-200/90 shadow-xs overflow-hidden divide-y divide-slate-100">
                {!activeClients.length ? (
                  <div className="px-[1em] py-[1.4em] text-center text-[0.86em] text-slate-500">
                    No wireless clients currently associated.
                  </div>
                ) : (
                  activeClients.map(({ lapId, lapHost, state, assoc }) => (
                    <div key={lapId} className="px-[0.9em] py-[0.75em] flex items-center justify-between gap-[0.6em]">
                      <div>
                        <div className="font-semibold text-[0.94em] text-slate-900">
                          {lapHost.hostname} <span className="font-mono text-[0.84em] font-normal text-slate-500">({lapHost.ip})</span>
                        </div>
                        <div className="text-[0.78em] text-slate-400">
                          WLAN: {assoc.wlan.ssid} · AP: {assoc.ap.name} · MAC {lapHost.mac} · {state.rssi ?? -42} dBm
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          disconnectLaptopWifi(lab, lapId)
                          sync()
                          showToast(`Disconnected ${lapHost.hostname} from ${wlc.hostname}`)
                        }}
                        className="px-[0.7em] py-[0.3em] rounded-[0.45em] bg-rose-50 hover:bg-rose-100 text-rose-600 text-[0.78em] font-medium cursor-pointer"
                      >
                        Disconnect
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
