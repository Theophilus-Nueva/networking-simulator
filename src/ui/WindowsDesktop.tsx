import { useEffect, useRef, useState } from 'react'
import { session } from '../lab'
import {
  renewHostLease, setHostDhcp, setHostStatic, validateStaticSettings,
} from '../network/dhcp'
import { hostInfo, pcLinkUp } from '../network/reach'
import type { HostIpSettings } from '../network/types'
import { activeLaptopAssociation } from '../network/wireless'
import { useUi } from '../store/ui'
import type { DesktopAppId } from './windows-meta'
import { WifiPanel } from './WifiPanel'

export function WindowsStartIcon({ className = 'w-[1.05em] h-[1.05em]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {/* Launcher mark: four uneven white panes, window-like without copying any vendor's logo. */}
      <g fill="#ffffff">
        <rect x="2.5" y="2.5" width="10.5" height="8" rx="1" />
        <rect x="14.5" y="2.5" width="7" height="8" rx="1" />
        <rect x="2.5" y="12" width="10.5" height="9.5" rx="1" />
        <rect x="14.5" y="12" width="7" height="9.5" rx="1" />
      </g>
    </svg>
  )
}

export function AppIcon({ app, className = 'w-[1.15em] h-[1.15em]' }: { app: DesktopAppId; className?: string }) {
  if (app === 'terminal') {
    // Old-school console: a beige-grey CRT on a base unit, a terminal prompt on its black screen,
    // and a yellow lightning bolt striking in from the top right.
    return (
      <svg viewBox="0 0 24 24" className={className} overflow="visible" aria-hidden="true">
        <g transform="translate(12 12) scale(0.96) translate(-12 -12)">
        {/* Base unit */}
        <path d="M2.4 19h17.6l1.7 2.6H0.7z" fill="#a1a1aa" stroke="#3f3f46" strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M13.6 20.3h4.8" stroke="#3f3f46" strokeWidth="0.7" strokeLinecap="round" />
        <g transform="translate(10 11) scale(1.18) translate(-10 -11.6)">
        {/* CRT body with a little depth on the right */}
        <path d="M16.6 5.2l2.2 1.4v9.6l-2.2 1.4z" fill="#71717a" stroke="#3f3f46" strokeWidth="0.8" strokeLinejoin="round" />
        <rect x="3.2" y="4.4" width="13.6" height="13.4" rx="1.2" fill="#d4d4d8" stroke="#3f3f46" strokeWidth="0.8" />
        {/* Screen with the terminal prompt */}
        <rect x="4.9" y="6.1" width="10.2" height="8.6" rx="0.8" fill="#18181b" />
        <path d="M6.6 8.6L8.8 10.4L6.6 12.2" fill="none" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="9.9" y1="12.3" x2="12.6" y2="12.3" stroke="#a1a1aa" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        {/* Lightning bolt */}
        <path d="M22.6 5.3L17.4 9.7L20.2 10.7L14.6 15.2" fill="none" stroke="#3f3f46" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M22.6 5.3L17.4 9.7L20.2 10.7L14.6 15.2" fill="none" stroke="#facc15" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    )
  }
  if (app === 'cmd') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="2" y="3" width="20" height="18" rx="2.6" fill="#0f172a" stroke="#64748b" strokeWidth="1.2" />
        <rect x="2.6" y="3.5" width="18.8" height="3.6" rx="1.5" fill="#334155" />
        <text x="5.2" y="16.4" fontSize="8.2" fontWeight="700" fontFamily="monospace" fill="#f8fafc">
          C:\
        </text>
      </svg>
    )
  }
  if (app === 'browser') {
    // Simple mark: a solid globe, one tilted orbit, and an envelope riding it (static).
    return (
      <svg viewBox="0 0 24 24" className={className} overflow="visible" aria-hidden="true">
        <g transform="translate(12 12) scale(1.12) translate(-12 -12)">
        <circle cx="12" cy="12.6" r="7.8" fill="#2563eb" />
        <ellipse cx="12" cy="12.6" rx="3.2" ry="7.8" fill="none" stroke="#ffffff" strokeWidth="1.3" strokeOpacity="0.55" />
        <ellipse cx="12" cy="12.6" rx="10.6" ry="3.4" transform="rotate(-22 12 12.6)" fill="none" stroke="#60a5fa" strokeWidth="1.5" />
        <g transform="translate(16.13 7.82) rotate(-22)">
          <rect x="-3.2" y="-2.2" width="6.4" height="4.4" rx="0.7" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1" />
          <path d="M-2.7 -1.6L0 0.5L2.7 -1.6" fill="none" stroke="#1d4ed8" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round" />
        </g>
        </g>
      </svg>
    )
  }
  if (app === 'wifi') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="3.8" fill="#0ea5e9" />
        <path d="M5.5 10.6a9.5 9.5 0 0 1 13 0" fill="none" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M8.3 13.8a5.5 5.5 0 0 1 7.4 0" fill="none" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="12" cy="17.2" r="1.35" fill="#ffffff" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {/* No tile, KDE Plasma (Breeze) style: grey monitor with a blue screen; an Ethernet plug overlaps its top-right
          corner (cut out by a mask) on a straight cord down to the desk, like a monitor-and-cable network icon. */}
      <defs>
        <mask id="netPlugCut">
          <rect x="0" y="0" width="24" height="24" fill="#fff" />
          <rect x="14.6" y="1.4" width="7.8" height="9.8" rx="2.6" fill="#000" />
        </mask>
      </defs>
      <g mask="url(#netPlugCut)">
        <rect x="1.5" y="3.8" width="16.5" height="12" rx="1.8" fill="#4d4d4d" />
        <rect x="3.1" y="5.4" width="13.3" height="8.8" rx="0.8" fill="#3daee9" />
      </g>
      <path d="M5.5 20.6h8M9.5 15.8v4.8" stroke="#4d4d4d" strokeWidth="2" strokeLinecap="round" />
      <path d="M18.5 10.4v10.4" stroke="#4d4d4d" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="15.8" y="2.6" width="5.4" height="7.4" rx="1.8" fill="#4d4d4d" />
      <path d="M17.3 2.6v2.1M18.5 2.6v2.1M19.7 2.6v2.1" stroke="#ffffff" strokeWidth="0.6" />
      <rect x="17.4" y="9.6" width="2.2" height="1.2" rx="0.3" fill="#4d4d4d" />
    </svg>
  )
}

export function TrayNetworkIcon({
  isLaptop,
  connected,
  className = 'w-[1em] h-[1em]',
}: {
  isLaptop: boolean
  connected: boolean
  className?: string
}) {
  return (
    <span className="relative inline-flex items-center justify-center">
      {isLaptop ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M5 12.55a11 11 0 0 1 14.08 0" />
          <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
          <circle cx="12" cy="19.5" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="4" y="4" width="16" height="11" rx="2" />
          <path d="M12 15v4M7 19h10" />
        </svg>
      )}
      <span
        className={`absolute -bottom-[0.12em] -right-[0.14em] w-[0.42em] h-[0.42em] rounded-full ring-1 ring-slate-900 ${
          connected ? 'bg-emerald-400' : 'bg-amber-400'
        }`}
      />
    </span>
  )
}

/** Settings -> Network & Internet page showing live adapter status and IP configuration. */
/**
 * Settings — Network & Internet. On a laptop it also holds the Wi-Fi page (joining networks), the way
 * Windows keeps Wi-Fi under network settings rather than as its own app.
 */
export function NetworkInfoApp({
  device,
  isLaptop,
  initialPage = 'status',
}: {
  device: string
  isLaptop: boolean
  initialPage?: 'status' | 'wifi'
}) {
  const [page, setPage] = useState<'status' | 'wifi'>(isLaptop ? initialPage : 'status')
  const request = useUi((s) => s.networkPageRequest)
  useEffect(() => {
    if (request !== 'wifi' || !isLaptop) return
    setPage('wifi')
    useUi.setState({ networkPageRequest: null })
  }, [request, isLaptop])
  if (!isLaptop) return <NetworkStatus device={device} isLaptop={false} />
  return (
    <div className="w-full flex-1 min-h-0 flex flex-col overflow-hidden bg-[#f4f5f7] select-none">
      <div role="tablist" aria-label="Network settings" className="shrink-0 flex gap-[0.3em] px-[1.1em] pt-[0.7em] border-b border-slate-200 bg-white">
        {([['status', 'Status'], ['wifi', 'Wi-Fi']] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={page === id}
            onClick={() => setPage(id)}
            className={`px-[0.8em] py-[0.4em] text-[0.82em] font-medium border-b-2 -mb-px cursor-pointer transition-colors ${
              page === id ? 'border-sky-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {page === 'wifi' ? (
        <WifiPanel device={device} />
      ) : (
        <NetworkStatus device={device} isLaptop onOpenWifi={() => setPage('wifi')} />
      )}
    </div>
  )
}

function NetworkStatus({
  device,
  isLaptop,
  onOpenWifi,
}: {
  device: string
  isLaptop: boolean
  onOpenWifi?: () => void
}) {
  useUi((s) => s.wifiRev)
  useUi((s) => s.terminalRev)

  const lab = session.lab
  const host = hostInfo(lab, device)
  const assoc = isLaptop ? activeLaptopAssociation(lab, device) : null
  const connected = isLaptop ? !!assoc : pcLinkUp(lab, device)
  const ifaceLabel = isLaptop
    ? (assoc ? `Wi-Fi · ${assoc.wlan.ssid}` : 'Wi-Fi · Not connected')
    : (connected ? 'Ethernet · FastEthernet0' : 'Ethernet · Media disconnected')


  return (
    <div className="mac-scroll w-full flex-1 min-h-0 overflow-y-auto bg-[#f4f5f7] text-slate-900 font-sans p-[1.1em] flex flex-col gap-[0.85em] select-none [&>*]:shrink-0">
      <div className="px-[0.2em] flex items-center justify-between gap-[0.8em]">
        <div className="flex items-center gap-[0.8em] min-w-0">
          <AppIcon app="network" className="w-[2.45em] h-[2.45em] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-[0.45em]">
              <h2 className="font-semibold text-[1.06em] text-slate-900 leading-tight">{host.hostname}</h2>
              <span className="text-[0.76em] font-medium px-[0.5em] py-[0.12em] rounded-full bg-slate-100 text-slate-600">
                {isLaptop ? 'Laptop' : 'Workstation'}
              </span>
            </div>
            {onOpenWifi ? (
              <button
                type="button"
                onClick={onOpenWifi}
                className="block text-[0.84em] text-sky-700 hover:underline mt-[0.16em] truncate cursor-pointer text-left"
              >
                {ifaceLabel}
              </button>
            ) : (
              <div className="text-[0.84em] text-slate-500 mt-[0.16em] truncate">{ifaceLabel}</div>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-[0.85em] px-[0.2em]">
        <div className="pb-[0.55em] flex items-center justify-between">
          <span className="font-semibold text-[0.92em] text-slate-900">Properties</span>
          <span className="text-[0.76em] text-slate-400">IPv4 Configuration</span>
        </div>
        <IpAssignmentCard key={device} device={device} connected={connected} />
      </div>
    </div>
  )
}

const IP_FIELDS: { key: keyof HostIpSettings; label: string; placeholder: string }[] = [
  { key: 'ip', label: 'IP address', placeholder: '' },
  { key: 'mask', label: 'Subnet mask', placeholder: '' },
  { key: 'gateway', label: 'Default gateway', placeholder: '' },
  { key: 'dns', label: 'Preferred DNS', placeholder: '' },
]

/** Default classful mask for a valid IPv4 address: A (1-126) /8, B (128-191) /16, C (192-223) /24, else null. */
function classfulMask(ip: string): string | null {
  const parts = ip.split('.')
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)) return null
  const first = Number(parts[0])
  if (first >= 1 && first <= 126) return '255.0.0.0'
  if (first >= 128 && first <= 191) return '255.255.0.0'
  if (first >= 192 && first <= 223) return '255.255.255.0'
  return null
}

/** IP assignment controls under Properties: Automatic (DHCP) or Manual static IPv4. */
function IpAssignmentCard({ device, connected }: { device: string; connected: boolean }) {
  useUi((s) => s.wifiRev)
  useUi((s) => s.terminalRev)
  const lab = session.lab
  const host = hostInfo(lab, device)
  const [mode, setMode] = useState(host.ipMode)
  const [form, setForm] = useState<HostIpSettings>(() => ({ ...host.staticConfig }))
  const [note, setNote] = useState<{ tone: 'ok' | 'error'; text: string; ip: string } | null>(null)
  // A note describes one result; drop it once the address changes for another reason (e.g. a new lease).
  const message = note && note.ip === hostInfo(lab, device).ip ? note : null
  const setMessage = (m: { tone: 'ok' | 'error'; text: string } | null) => setNote(m && { ...m, ip: hostInfo(lab, device).ip })

  const apply = () => session.notifyWirelessChanged()

  /** Asks for a DHCP lease (switching to DHCP first if needed) and reports how it went. */
  const requestLease = () => {
    const result = hostInfo(lab, device).ipMode === 'dhcp' ? renewHostLease(lab, device) : setHostDhcp(lab, device)
    apply()
    setMessage(
      result === 'ok'
        ? { tone: 'ok', text: `Leased ${hostInfo(lab, device).ip} from ${hostInfo(lab, device).dhcpServer}.` }
        : result === 'no-link'
          ? { tone: 'error', text: 'Set to DHCP. It will get an address once the network is connected.' }
          : { tone: 'error', text: 'No DHCP server answered, so the PC assigned itself a 169.254.x.x address.' },
    )
  }

  // Manual settings save themselves: shortly after typing stops (quietly, only once they're valid), and on
  // leaving a field or pressing Enter (where a mistake is reported).
  const saveTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(saveTimer.current), [])
  const saveStatic = (f: HostIpSettings, reportErrors: boolean) => {
    window.clearTimeout(saveTimer.current)
    const settings = { ip: f.ip.trim(), mask: f.mask.trim(), gateway: f.gateway.trim(), dns: f.dns.trim() }
    const now = hostInfo(lab, device)
    if (now.ipMode === 'static' && IP_FIELDS.every(({ key }) => settings[key] === now.staticConfig[key])) return
    const err = validateStaticSettings(settings)
    if (err) {
      if (reportErrors) setMessage({ tone: 'error', text: err })
      return
    }
    setHostStatic(lab, device, settings)
    apply()
    setMessage({ tone: 'ok', text: 'Saved.' })
  }

  // Switching to DHCP shows a short "requesting" spinner before the lease lands, like a real DHCP exchange.
  const [requesting, setRequesting] = useState(false)
  const leaseTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(leaseTimer.current), [])

  const choose = (m: 'dhcp' | 'static') => {
    if (m === mode) return
    setMode(m)
    setMessage(null)
    window.clearTimeout(leaseTimer.current)
    setRequesting(false)
    if (m === 'dhcp') {
      if (hostInfo(lab, device).ipMode === 'dhcp') return
      setRequesting(true)
      leaseTimer.current = window.setTimeout(() => {
        setRequesting(false)
        requestLease()
      }, 1400)
    } else saveStatic(form, false)
  }

  return (
      <div className="flex flex-col gap-[0.7em] text-[0.83em]" onKeyDown={(e) => e.stopPropagation()}>
        <div role="radiogroup" aria-label="IP assignment" className="inline-flex self-start rounded-[0.6em] bg-slate-100 p-[0.2em]">
          {(['dhcp', 'static'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => choose(m)}
              className={`px-[0.85em] py-[0.3em] rounded-[0.45em] font-medium cursor-pointer transition-colors ${
                mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {m === 'dhcp' ? 'DHCP' : 'Static'}
            </button>
          ))}
        </div>

        {mode === 'static' ? (
          <div className="grid grid-cols-2 gap-x-[1.1em] gap-y-[0.55em]">
            {IP_FIELDS.map(({ key, label, placeholder }) => (
              <label key={key} className="flex flex-col gap-[0.2em]">
                <span className="text-slate-500 text-[0.9em]">{label}</span>
                <input
                  value={form[key]}
                  placeholder={placeholder}
                  spellCheck={false}
                  inputMode="decimal"
                  onChange={(e) => {
                    const next = { ...form, [key]: e.target.value }
                    setForm(next)
                    setMessage(null)
                    window.clearTimeout(saveTimer.current)
                    saveTimer.current = window.setTimeout(() => saveStatic(next, false), 700)
                  }}
                  onBlur={() => {
                    // Like Packet Tracer: leaving a valid IP with the mask still empty fills in its classful mask.
                    const mask = key === 'ip' && !form.mask.trim() ? classfulMask(form.ip.trim()) : null
                    if (!mask) return saveStatic(form, true)
                    const next = { ...form, mask }
                    setForm(next)
                    saveStatic(next, true)
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter') saveStatic(form, true) }}
                  className="font-mono px-[0.55em] py-[0.32em] rounded-[0.45em] border border-slate-300 bg-white text-slate-900 outline-none focus:border-slate-400"
                />
              </label>
            ))}
          </div>
        ) : (
          requesting ? (
            <div role="status" className="flex items-center gap-[0.55em] py-[0.9em] text-slate-500">
              <span className="w-[1.05em] h-[1.05em] rounded-full border-2 border-slate-300 border-t-slate-600 animate-spin" aria-hidden />
              Requesting an address from a DHCP server…
            </div>
          ) : <>
            <div className="grid grid-cols-2 gap-x-[1.1em] gap-y-[0.58em]">
              <div>
                <div className="text-slate-400 text-[0.86em]">IPv4 address</div>
                <div className="font-mono font-medium text-slate-800">{host.ip === '0.0.0.0' ? '—' : host.ip}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[0.86em]">Subnet mask</div>
                <div className="font-mono font-medium text-slate-800">{host.mask === '0.0.0.0' ? '—' : host.mask}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[0.86em]">Default gateway</div>
                <div className="font-mono font-medium text-slate-800">{host.gateway || '—'}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[0.86em]">DNS server</div>
                <div className="font-mono font-medium text-slate-800">{host.dns || '—'}</div>
              </div>
            </div>
            <p className="text-slate-500 leading-snug">
              Gets an address, mask, gateway and DNS from a router <span className="font-mono">ip dhcp pool</span> on this
              {' '}{connected ? 'network' : 'network once it is connected'}.
            </p>
          </>
        )}

        <div>
          <div className="text-slate-400 text-[0.86em]">Physical address (MAC)</div>
          <div className="font-mono font-medium text-slate-800">{host.mac}</div>
        </div>

        {message && (
          <span role="status" className={message.tone === 'ok' ? 'text-emerald-700' : 'text-amber-700'}>
            {message.text}
          </span>
        )}
      </div>
  )
}
