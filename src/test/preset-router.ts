import type { Lab } from '../network/types'

/**
 * Routers and hosts now boot factory-blank (no addresses, interfaces shut, no routes).
 * Most tests exercise a working LAN, so this gives every router and host the classic
 * lab setup: Gig0/0 WAN to the ISP, Gig0/1 as the LAN gateway, default route out.
 */
export function presetRouters(lab: Lab) {
  for (const [id, cfg] of Object.entries(lab.configs)) {
    if (cfg.type !== 'router') continue
    const index = lab.devices[id]?.index ?? 1
    Object.assign(cfg.ports['Gig0/0'], { adminUp: true, description: 'WAN Uplink', ip: `203.0.113.${2 + (index - 1) * 4}`, mask: '255.255.255.252' })
    Object.assign(cfg.ports['Gig0/1'], { adminUp: true, description: 'LAN Gateway', ip: `192.168.${index}.1`, mask: '255.255.255.0' })
    cfg.staticRoutes = [{ dest: '0.0.0.0', mask: '0.0.0.0', nextHop: '203.0.113.1' }]
  }
  // Hosts boot unaddressed too: give each the classic static address (PCs .10+, laptops .20+).
  for (const [id, host] of Object.entries(lab.hosts)) {
    const index = lab.devices[id]?.index ?? 1
    const ip = `192.168.1.${(host.kind === 'pc' ? 9 : 19) + index}`
    const settings = { ip, mask: '255.255.255.0', gateway: '192.168.1.1', dns: '8.8.8.8' }
    Object.assign(host, settings, { ipMode: 'static', staticConfig: { ...settings } })
  }
}
