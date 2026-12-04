import { useState } from 'react'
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

/** Simulated web browser showing Cisco WLC1's management HTTPS UI (gated on real network reachability). */
export function WlcBrowser({ device }: { device: FocusDevice }) {
  useUi((s) => s.wifiRev)
  useUi((s) => s.terminalRev)
  useUi((s) => s.devicesRev)

  const lab = session.lab
  const wlcEntries = Object.entries(lab.wireless.wlcs)
  const [selectedWlcId, setSelectedWlcId] = useState('wlc')
  const activeWlcId = lab.wireless.wlcs[selectedWlcId] ? selectedWlcId : (wlcEntries[0]?.[0] ?? 'wlc')
  const wlc = lab.wireless.wlcs[activeWlcId] ?? lab.wireless.wlc
  const net = lab.network
  const host = hostInfo(lab, device)
  const isLaptop = lab.devices[device]?.kind === 'laptop' || device.startsWith('laptop')
  const reachable = canReachWlc(lab, device, wlc.mgmtIp)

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
        <div className="flex-1 min-w-0 flex items-center gap-[0.45em] bg-slate-100 rounded-[0.5em] px-[0.65em] py-[0.28em] text-[0.84em]">
          <span
            className={`w-[0.5em] h-[0.5em] rounded-full shrink-0 ${reachable ? 'bg-emerald-500' : 'bg-amber-400'}`}
            aria-hidden="true"
          />
          <span className="font-mono text-slate-700 truncate">https://{wlc.mgmtIp}</span>
          {wlcEntries.length > 1 && (
            <div className="flex items-center gap-1 ml-2">
              {wlcEntries.map(([id, item]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedWlcId(id)}
                  className={`px-[0.45em] py-[0.08em] rounded text-[0.78em] font-medium cursor-pointer ${
                    activeWlcId === id ? 'bg-sky-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {item.hostname}
                </button>
              ))}
            </div>
          )}
          <span className="ml-auto text-[0.85em] text-slate-400 shrink-0">
            {reachable ? 'HTTPS' : 'Offline'}
          </span>
        </div>
        <button
          type="button"
          onClick={sync}
          className="px-[0.65em] py-[0.28em] rounded-[0.45em] bg-slate-100 hover:bg-slate-200 text-slate-600 text-[0.8em] font-medium cursor-pointer transition-colors"
        >
          Refresh
        </button>
      </div>

      {!reachable ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-[1.35em] flex flex-col justify-center">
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
          {/* Cisco WLC Banner & Nav */}
          <div className="shrink-0 bg-sky-600 text-white px-[1em] py-[0.6em] flex items-center justify-between gap-[0.6em]">
            <div className="min-w-0">
              <div className="font-semibold text-[0.98em] leading-tight truncate">
                Cisco {wlc.hostname} · Wireless Controller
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

          <div className="flex-1 min-h-0 overflow-y-auto p-[1em] flex flex-col gap-[0.75em]">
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
