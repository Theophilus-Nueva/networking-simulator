import { useState } from 'react'
import { session } from '../lab'
import { hostInfo } from '../network/reach'
import {
  activeLaptopAssociation, connectLaptopWifi, disconnectLaptopWifi, scanWifiNetworks, setLaptopRadio,
} from '../network/wireless'
import { showToast, useUi } from '../store/ui'

function WifiIcon({ className = 'w-[1.2em] h-[1.2em]', off = false }: { className?: string; off?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M5 12.55a11 11 0 0 1 14.08 0" />
      <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
      <path d="M2 8.82a15 15 0 0 1 20 0" />
      <circle cx="12" cy="20" r="1" fill="currentColor" stroke="none" />
      {off && <line x1="3" y1="3" x2="21" y2="21" />}
    </svg>
  )
}

function LockIcon({ className = 'w-[0.95em] h-[0.95em]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  )
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex h-[1.55em] w-[2.75em] shrink-0 items-center rounded-full p-[0.18em] transition-colors cursor-pointer ${
        checked ? 'bg-sky-500' : 'bg-slate-300'
      }`}
    >
      <span
        className={`h-[1.18em] w-[1.18em] rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-[1.2em]' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

/** Modern OS-style Wi-Fi Settings app rendered inside the 3D laptop display overlay. */
export function WifiPanel({ device = 'laptop' }: { device?: string }) {
  useUi((s) => s.wifiRev)
  const { wlcs, aps, laptops } = session.lab.wireless
  const laptop = laptops[device] ?? session.lab.wireless.laptop
  const host = hostInfo(session.lab, device)
  const assoc = activeLaptopAssociation(session.lab, device)
  const activeWlan = assoc?.wlan
  const connected = !!assoc
  const joinedPairs = Object.entries(session.lab.network.apJoinedWlcId).filter(([, wId]) => wId !== null)
  const apJoined = joinedPairs.length > 0
  const networks = scanWifiNetworks(session.lab, device)
  const wlc = assoc?.wlc ?? wlcs[joinedPairs[0]?.[1] ?? 'wlc'] ?? session.lab.wireless.wlc
  const ap = assoc?.ap ?? aps[joinedPairs[0]?.[0] ?? 'ap'] ?? session.lab.wireless.ap

  const [joiningSsid, setJoiningSsid] = useState<string | null>(null)
  const [passphrase, setPassphrase] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sync = () => session.notifyWirelessChanged()

  const handleToggleRadio = () => {
    setLaptopRadio(session.lab, !laptop.radioOn, device)
    setJoiningSsid(null)
    setError(null)
    sync()
  }

  const handleJoin = (ssid: string, key = '') => {
    const res = connectLaptopWifi(session.lab, ssid, key, device)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setError(null)
    setJoiningSsid(null)
    setPassphrase('')
    setShowKey(false)
    sync()
    showToast(`${host.hostname} connected to ${ssid}`)
  }

  const handleDisconnect = () => {
    disconnectLaptopWifi(session.lab, device)
    setError(null)
    sync()
    showToast(`${host.hostname} disconnected from Wi-Fi`)
  }

  return (
    <div className="mac-scroll w-full flex-1 min-h-0 overflow-y-auto bg-[#f4f5f7] text-slate-900 font-sans p-[1.15em] flex flex-col gap-[0.9em] select-none">
      {/* Main Wi-Fi Toggle Card */}
      <div className="bg-white rounded-[0.85em] border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-[1em] py-[0.85em] flex items-center justify-between gap-[0.85em]">
        <div className="flex items-center gap-[0.8em] min-w-0">
          <div
            className={`w-[2.45em] h-[2.45em] rounded-[0.65em] grid place-items-center shrink-0 transition-colors ${
              connected
                ? 'bg-emerald-500 text-white'
                : laptop.radioOn
                  ? 'bg-sky-500 text-white'
                  : 'bg-slate-200 text-slate-500'
            }`}
          >
            <WifiIcon className="w-[1.3em] h-[1.3em]" off={!laptop.radioOn} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-[0.5em]">
              <h2 className="font-semibold text-[1.08em] text-slate-900 leading-tight">Wi-Fi</h2>
              <span className="text-[0.78em] font-medium px-[0.5em] py-[0.12em] rounded-full bg-slate-100 text-slate-500">
                {host.hostname}
              </span>
            </div>
            <div className="flex items-center gap-[0.4em] mt-[0.18em] text-[0.84em]">
              <span
                className={`w-[0.5em] h-[0.5em] rounded-full shrink-0 ${
                  connected ? 'bg-emerald-500' : laptop.radioOn ? 'bg-amber-400' : 'bg-slate-300'
                }`}
              />
              <span className={`truncate ${connected ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                {activeWlan ? `Connected · ${activeWlan.ssid}` : laptop.radioOn ? 'Not connected' : 'Wi-Fi is turned off'}
              </span>
            </div>
          </div>
        </div>
        <Toggle checked={laptop.radioOn} onChange={handleToggleRadio} label="Wi-Fi radio" />
      </div>

      {/* Active Connection Properties Card */}
      {connected && activeWlan && (
        <div className="bg-white rounded-[0.85em] border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="px-[1em] py-[0.75em] flex items-center justify-between gap-[0.6em] border-b border-slate-100">
            <div className="min-w-0">
              <div className="font-semibold text-[0.96em] text-slate-900 truncate">{activeWlan.ssid}</div>
              <div className="text-[0.8em] text-slate-500">
                {activeWlan.security} · {activeWlan.band} · Ch {activeWlan.channel} · via {ap.name}
              </div>
            </div>
            <div className="flex items-center gap-[0.45em] shrink-0">
              <button
                type="button"
                onClick={() => useUi.setState({ laptopApp: 'cmd' })}
                className="px-[0.75em] py-[0.34em] rounded-[0.55em] bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-[0.82em] font-medium cursor-pointer transition-colors"
              >
                Open Command Prompt
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-[0.75em] py-[0.34em] rounded-[0.55em] bg-rose-50 hover:bg-rose-100 text-rose-600 text-[0.82em] font-medium cursor-pointer transition-colors"
              >
                Disconnect
              </button>
            </div>
          </div>

          <div className="px-[1em] py-[0.75em] grid grid-cols-2 gap-x-[1.1em] gap-y-[0.5em] text-[0.82em] bg-slate-50/60">
            <div>
              <div className="text-slate-400 text-[0.88em]">IPv4 address</div>
              <div className="font-mono text-slate-800 font-medium">{host.ip}</div>
            </div>
            <div>
              <div className="text-slate-400 text-[0.88em]">Subnet mask</div>
              <div className="font-mono text-slate-800 font-medium">{host.mask}</div>
            </div>
            <div>
              <div className="text-slate-400 text-[0.88em]">Default gateway</div>
              <div className="font-mono text-slate-800 font-medium">{host.gateway}</div>
            </div>
            <div>
              <div className="text-slate-400 text-[0.88em]">Hardware MAC</div>
              <div className="font-mono text-slate-700">{host.mac}</div>
            </div>
          </div>
        </div>
      )}

      {/* Nearby Networks Section */}
      <div className="flex flex-col gap-[0.4em]">
        <div className="px-[0.3em] flex items-center justify-between text-[0.76em] font-semibold uppercase tracking-wider text-slate-400">
          <span>Networks</span>
          <span>Wi-Fi 6E Wireless Adapter</span>
        </div>

        <div className="bg-white rounded-[0.85em] border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden divide-y divide-slate-100">
          {!laptop.radioOn ? (
            <div className="px-[1em] py-[1.25em] text-center flex flex-col items-center gap-[0.35em]">
              <WifiIcon className="w-[1.6em] h-[1.6em] text-slate-300" off />
              <div className="text-[0.88em] font-medium text-slate-600">Wi-Fi is turned off</div>
              <div className="text-[0.8em] text-slate-400">Turn on Wi-Fi above to see nearby networks.</div>
            </div>
          ) : networks.length === 0 ? (
            <div className="px-[1em] py-[1.25em] text-center flex flex-col items-center gap-[0.35em]">
              <WifiIcon className="w-[1.6em] h-[1.6em] text-slate-300" off />
              <div className="text-[0.88em] font-medium text-slate-600">No networks in range</div>
              <div className="text-[0.8em] text-slate-400">
                {!apJoined
                  ? 'Wire WLC1 and AP1 into the Switch so AP1 joins via CAPWAP.'
                  : !ap.radioEnabled
                    ? 'AP1 wireless radio is disabled in WLC1.'
                    : 'No enabled WLANs are configured on WLC1.'}
              </div>
            </div>
          ) : (
            networks.map((net) => {
              const isJoining = joiningSsid === net.ssid && !net.connected
              return (
                <div key={`${net.wlcId}-${net.wlanId}`} className="px-[1em] py-[0.8em] flex flex-col gap-[0.65em]">
                  <div className="flex items-center justify-between gap-[0.65em]">
                    <div className="flex items-center gap-[0.7em] min-w-0">
                      <WifiIcon className={`w-[1.25em] h-[1.25em] shrink-0 ${net.connected ? 'text-emerald-500' : 'text-slate-600'}`} />
                      <div className="min-w-0">
                        <div className="font-medium text-[0.94em] text-slate-900 truncate">{net.ssid}</div>
                        <div className="text-[0.78em] text-slate-400">
                          {net.security === 'Open' ? 'Open' : 'WPA2'} · {net.band} · Ch {net.channel} · {net.signalPct}% ({net.rssi} dBm)
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-[0.55em] shrink-0">
                      {net.security === 'WPA2-Personal' && (
                        <span title="WPA2-Personal secured" className="text-slate-400">
                          <LockIcon />
                        </span>
                      )}
                      {net.connected ? (
                        <span className="px-[0.65em] py-[0.25em] rounded-full bg-emerald-50 text-emerald-700 text-[0.8em] font-medium">
                          Connected
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setError(null)
                            if (net.security === 'Open') {
                              handleJoin(net.ssid)
                            } else {
                              setJoiningSsid(isJoining ? null : net.ssid)
                              setPassphrase('')
                              setShowKey(false)
                            }
                          }}
                          className={`px-[0.85em] py-[0.34em] rounded-[0.55em] text-[0.82em] font-medium cursor-pointer transition-colors ${
                            isJoining
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                              : 'bg-sky-500 hover:bg-sky-600 text-white shadow-xs'
                          }`}
                        >
                          {isJoining ? 'Cancel' : 'Connect'}
                        </button>
                      )}
                    </div>
                  </div>

                  {isJoining && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        handleJoin(net.ssid, passphrase)
                      }}
                      className="rounded-[0.65em] bg-slate-50 border border-slate-200/80 p-[0.75em] flex flex-col gap-[0.5em]"
                    >
                      <div className="flex items-center justify-between text-[0.8em]">
                        <label htmlFor="wifi-passphrase" className="font-medium text-slate-700">
                          Enter the network security key
                        </label>
                        <span className="text-slate-400">WPA2-Personal</span>
                      </div>
                      <div className="flex items-center gap-[0.45em]">
                        <div className="relative flex-1 min-w-0">
                          <input
                            id="wifi-passphrase"
                            type={showKey ? 'text' : 'password'}
                            aria-label="Wi-Fi passphrase"
                            value={passphrase}
                            onChange={(e) => setPassphrase(e.target.value)}
                            placeholder="Password"
                            autoFocus
                            className="w-full pl-[0.7em] pr-[3.2em] py-[0.4em] rounded-[0.55em] bg-white border border-slate-300 text-slate-900 text-[0.88em] focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                          />
                          <button
                            type="button"
                            onClick={() => setShowKey((s) => !s)}
                            className="absolute right-[0.5em] top-1/2 -translate-y-1/2 text-[0.76em] font-medium text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            {showKey ? 'Hide' : 'Show'}
                          </button>
                        </div>
                        <button
                          type="submit"
                          className="shrink-0 px-[0.95em] py-[0.42em] rounded-[0.55em] bg-sky-500 hover:bg-sky-600 text-white text-[0.85em] font-medium shadow-xs cursor-pointer transition-colors"
                        >
                          Join
                        </button>
                      </div>
                      {error && (
                        <div role="alert" className="text-[0.8em] font-medium text-rose-600">
                          {error}
                        </div>
                      )}
                    </form>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Wireless Controller Status Card */}
      <div className="mt-auto bg-white rounded-[0.85em] border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-[1em] py-[0.72em] flex items-center justify-between gap-[0.65em]">
        <div className="min-w-0">
          <div className="flex items-center gap-[0.45em]">
            <span className="text-[0.86em] font-medium text-slate-800 truncate">
              {wlc.hostname} · {wlc.mgmtIp}
            </span>
            <span
              className={`text-[0.72em] font-medium px-[0.5em] py-[0.1em] rounded-full shrink-0 ${
                apJoined ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {apJoined ? `${ap.name} Joined` : `${ap.name} Not Joined`}
            </span>
          </div>
          <div className="text-[0.76em] text-slate-400 truncate">
            Manage WLANs in Browser (https://{wlc.mgmtIp}) or via WLC console
          </div>
        </div>
        <button
          type="button"
          onClick={() => useUi.setState({ laptopApp: 'browser' })}
          className="shrink-0 px-[0.75em] py-[0.34em] rounded-[0.5em] bg-slate-100 hover:bg-slate-200 text-slate-700 text-[0.78em] font-medium cursor-pointer transition-colors"
        >
          WLC Web UI
        </button>
      </div>
    </div>
  )
}
