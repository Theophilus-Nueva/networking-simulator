import { dhcpBindings } from '../network/dhcp'
import { vtyLogins } from '../network/vty'
import { collectHubEndpoints, deviceKindOf, findPort, getPhysicalPeer, isPortLinkUp } from '../network/topology'
import type { DevId, Lab } from '../network/types'
import { buildRunningConfig } from './running-config'
import { computeNetworkAddr, formatUptime, maskToCidr, matchAbbrev, resolveInterfaceName } from './utils'

export function executeShowCommand(lab: Lab, devId: DevId, args: string[]) {
  const cfg = lab.configs[devId];
  if (args.length === 0) return '% Incomplete command.';

  const subList = [
    'running-config', 'startup-config', 'version', 'ip', 'interfaces', 'vlan',
    'mac', 'spanning-tree', 'port-security', 'cdp', 'arp', 'access-lists',
    'clock', 'history', 'ssh', 'users',
  ];
  const sub = matchAbbrev(args[0], subList);
  if (sub === '__AMBIGUOUS__') return `% Ambiguous command:  "show ${args.join(' ')}"`;
  if (!sub) return '% Invalid input detected at \'^\' marker.';

  if (sub === 'running-config') {
    if (lab.console.mode === 'user') return '% Invalid input detected at \'^\' marker.';
    return buildRunningConfig(lab, devId);
  }

  if (sub === 'startup-config') {
    if (lab.console.mode === 'user') return '% Invalid input detected at \'^\' marker.';
    return cfg.startupConfig ? cfg.startupConfig : 'startup-config is not present';
  }

  if (sub === 'version') {
    return [
      `Cisco IOS Software, ${cfg.model} Software (${cfg.iosImage}), Version ${cfg.iosVersion}, RELEASE SOFTWARE (fc1)`,
      `System image file is "flash:/${cfg.iosImage}"`,
      '',
      `cisco ${cfg.model} processor with 262144K bytes of memory.`,
      `Processor board ID ${cfg.serial}`,
      cfg.type === 'switch' ? '8 FastEthernet interfaces' : '4 Gigabit Ethernet interfaces',
      `Base ethernet MAC Address       : ${cfg.baseMac}`,
      `${cfg.hostname} uptime is ${formatUptime(cfg.bootTime)}`,
      'Configuration register is 0x2102',
    ].join('\n');
  }

  if (sub === 'clock') {
    const now = new Date();
    return now.toUTCString().replace('GMT', 'UTC');
  }

  if (sub === 'ssh') {
    const ssh = vtyLogins(lab, devId).filter((v) => v.proto === 'ssh');
    const out: string[] = [];
    if (ssh.length) {
      out.push('Connection Version Mode Encryption  Hmac         State                 Username');
      for (const v of ssh) {
        const ver = cfg.sshVersion === 1 ? '1.5' : '2.0';
        for (const mode of ['IN', 'OUT']) {
          out.push(`${String(v.line).padEnd(11)}${ver.padEnd(8)}${mode.padEnd(5)}aes256-cbc  hmac-sha1    Session started       ${v.user}`);
        }
      }
    } else {
      out.push('%No SSHv2 server connections running.');
    }
    out.push('%No SSHv1 server connections running.');
    return out.join('\n');
  }

  if (sub === 'users') {
    const here = lab.console.vty;
    const out = ['    Line       User       Host(s)              Idle       Location'];
    out.push(`${here ? ' ' : '*'}  0 con 0                idle                 00:00:00`);
    for (const v of vtyLogins(lab, devId)) {
      const mark = here && here.line === v.line ? '*' : ' ';
      out.push(`${mark}${String(v.line + 2).padStart(3)} vty ${String(v.line).padEnd(6)}${v.user.padEnd(11)}idle                 00:00:00 ${v.from}`);
    }
    out.push('', '  Interface    User               Mode         Idle     Peer Address');
    return out.join('\n');
  }

  if (sub === 'history') {
    return lab.console.history.slice(-15).map(h => `  ${h}`).join('\n');
  }

  if (sub === 'access-lists') {
    const keys = Object.keys(cfg.acls);
    if (!keys.length) return '';
    const out: string[] = [];
    for (const id of keys.map(Number)) {
      const isExt = Number(id) >= 100;
      out.push(`${isExt ? 'Extended' : 'Standard'} IP access list ${id}`);
      cfg.acls[id].forEach((rule, i) => out.push(`    ${(i + 1) * 10} ${rule}`));
    }
    return out.join('\n');
  }

  if (sub === 'ip') {
    if (args.length < 2) return '% Incomplete command.';
    const ipSub = matchAbbrev(args[1], ['interface', 'route', 'dhcp', 'arp', 'ssh']);
    if (!ipSub || ipSub === '__AMBIGUOUS__') return '% Invalid input detected at \'^\' marker.';

    if (ipSub === 'ssh') {
      const timing = `Authentication timeout: ${cfg.sshTimeout} secs; Authentication retries: ${cfg.sshRetries}`;
      const version = cfg.sshVersion === 2 ? '2.0' : cfg.sshVersion === 1 ? '1.5' : '1.99';
      if (!cfg.rsaKeyBits) {
        return [
          `SSH Disabled - version ${version}`,
          '%Please create RSA keys to enable SSH (and of atleast 768 bits for SSH v2).',
          timing,
        ].join('\n');
      }
      return [
        `SSH Enabled - version ${version}`,
        timing,
        `Minimum expected Diffie Hellman key size : 1024 bits`,
        `IOS Keys in SECSH format(ssh-rsa, base64 encoded): ${cfg.rsaKeyBits} bits`,
      ].join('\n');
    }

    if (ipSub === 'interface') {
      const header = 'Interface              IP-Address      OK? Method Status                Protocol';
      const rows = [header];
      for (const pCfg of Object.values(cfg.ports)) {
        const pObj = findPort(lab, devId, pCfg.name);
        const linked = isPortLinkUp(lab, pObj);
        const status = !pCfg.adminUp ? 'administratively down' : (linked ? 'up' : 'down');
        const proto = (pCfg.adminUp && linked) ? 'up' : 'down';
        const ip = pCfg.ip || 'unassigned';
        const method = ip === 'unassigned' ? 'unset' : 'manual';
        rows.push(
          pCfg.fullName.padEnd(23) +
          ip.padEnd(16) +
          'YES '.padEnd(4) +
          method.padEnd(7) +
          status.padEnd(22) +
          proto
        );
      }
      if (cfg.type === 'switch') {
        for (const svi of Object.values(cfg.svis)) {
          const status = svi.adminUp ? 'up' : 'administratively down';
          const proto = svi.adminUp ? 'up' : 'down';
          rows.push(
            svi.name.padEnd(23) +
            svi.ip.padEnd(16) +
            'YES '.padEnd(4) +
            (svi.ip === 'unassigned' ? 'unset' : 'manual').padEnd(7) +
            status.padEnd(22) +
            proto
          );
        }
      }
      return rows.join('\n');
    }

    if (ipSub === 'route') {
      if (cfg.type === 'switch') {
        return cfg.defaultGateway
          ? `Default gateway is ${cfg.defaultGateway}`
          : 'Default gateway is not set';
      }
      const out = [
        'Codes: L - local, C - connected, S - static, R - RIP, O - OSPF, * - candidate default',
        '',
      ];
      const hasDefault = cfg.staticRoutes.find(r => r.dest === '0.0.0.0' && r.mask === '0.0.0.0');
      out.push(hasDefault ? `Gateway of last resort is ${hasDefault.nextHop} to network 0.0.0.0` : 'Gateway of last resort is not set');
      out.push('');

      for (const pCfg of Object.values(cfg.ports)) {
        const pObj = findPort(lab, devId, pCfg.name);
        if (pCfg.ip !== 'unassigned' && pCfg.adminUp && (pCfg.name === 'Gig0/0' || isPortLinkUp(lab, pObj))) {
          const net = computeNetworkAddr(pCfg.ip, pCfg.mask);
          const cidr = maskToCidr(pCfg.mask);
          out.push(`C    ${net}/${cidr} is directly connected, ${pCfg.fullName}`);
          out.push(`L    ${pCfg.ip}/32 is directly connected, ${pCfg.fullName}`);
        }
      }
      for (const r of cfg.staticRoutes) {
        const isDef = r.dest === '0.0.0.0' && r.mask === '0.0.0.0';
        out.push(`${isDef ? 'S*' : 'S '}   ${r.dest}/${maskToCidr(r.mask)} [1/0] via ${r.nextHop}`);
      }
      return out.join('\n');
    }

    if (ipSub === 'dhcp') {
      if (cfg.type !== 'router') return '% Invalid input detected at \'^\' marker.';
      const what = matchAbbrev(args[2], ['binding', 'conflict', 'pool']);
      if (!args[2]) return '% Incomplete command.';
      if (what === 'binding') {
        const out = [
          'Bindings from all pools not associated with VRF:',
          'IP address          Client-ID/              Lease expiration        Type       State      Interface',
          '                    Hardware address/',
          '                    User name',
        ];
        for (const b of dhcpBindings(lab, devId)) {
          out.push(
            b.ip.padEnd(20) + b.clientId.padEnd(24) + formatLeaseDate(b.expires).padEnd(24)
            + 'Automatic  Active     ' + b.interfaceName,
          );
        }
        return out.join('\n');
      }
      if (what === 'conflict') {
        // Clients never take an address already in use, so the server never logs a conflict.
        return 'IP address        Detection method   Detection time          VRF';
      }
      if (what !== 'pool') return '% Invalid input detected at \'^\' marker.';
      const pools = Object.entries(cfg.dhcpPools).filter(([name]) => !args[3] || name === args[3]);
      if (!pools.length) return args[3] ? `% Pool ${args[3]} not found.` : 'No DHCP pools configured.';
      const out: string[] = [];
      // Same layout as the original prototype (checked line for line by cli-parity.test.ts).
      for (const [name, p] of pools) {
        out.push(`Pool ${name} :`);
        out.push(` Network        : ${p.network || 'unset'} ${p.mask || ''}`);
        out.push(` Default-router : ${p.defaultRouter || 'unset'}`);
        out.push(` DNS-server     : ${p.dnsServer || 'unset'}`);
        out.push('');
      }
      return out.join('\n').trimEnd();
    }
  }

  if (sub === 'interfaces') {
    if (args[1]) {
      const opt = matchAbbrev(args[1], ['status', 'trunk', 'switchport']);
      if (opt === 'status' && cfg.type === 'switch') {
        const rows = ['Port      Name               Status       Vlan       Duplex  Speed Type'];
        for (const pCfg of Object.values(cfg.ports)) {
          const pObj = findPort(lab, devId, pCfg.name);
          const st = !pCfg.adminUp ? 'disabled' : (isPortLinkUp(lab, pObj) ? 'connected' : 'notconnect');
          const vl = pCfg.mode === 'trunk' ? 'trunk' : String(pCfg.vlan);
          rows.push(
            pCfg.name.padEnd(10) +
            (pCfg.description || '').slice(0, 18).padEnd(19) +
            st.padEnd(13) +
            vl.padEnd(11) +
            pCfg.duplex.padEnd(8) +
            pCfg.speed.padEnd(6) +
            '10/100BaseTX'
          );
        }
        return rows.join('\n');
      }
      if (opt === 'trunk' && cfg.type === 'switch') {
        const trunks = Object.values(cfg.ports).filter(p => p.mode === 'trunk');
        if (!trunks.length) return '';
        const rows = ['Port        Mode         Encapsulation  Status        Native vlan'];
        for (const t of trunks) {
          const pObj = findPort(lab, devId, t.name);
          rows.push(
            t.name.padEnd(12) +
            'on'.padEnd(13) +
            '802.1q'.padEnd(15) +
            (isPortLinkUp(lab, pObj) ? 'trunking' : 'not-trunking').padEnd(14) +
            String(t.nativeVlan)
          );
        }
        rows.push('', 'Port        Vlans allowed on trunk');
        for (const t of trunks) {
          rows.push(`${t.name.padEnd(12)}${t.allowedVlans}`);
        }
        return rows.join('\n');
      }
      if (opt === 'switchport' && cfg.type === 'switch') {
        const out: string[] = [];
        for (const pCfg of Object.values(cfg.ports)) {
          out.push(
            `Name: ${pCfg.name}`,
            `Switchport: Enabled`,
            `Administrative Mode: static ${pCfg.mode}`,
            `Access Mode VLAN: ${pCfg.vlan} (${(cfg.vlans[pCfg.vlan] && cfg.vlans[pCfg.vlan].name) || 'inactive'})`,
            `Trunking Native Mode VLAN: ${pCfg.nativeVlan}`,
            ''
          );
        }
        return out.join('\n').trimEnd();
      }
      const targetIf = resolveInterfaceName(lab, devId, args.slice(1).join(''));
      if (targetIf && cfg.ports[targetIf]) {
        const pCfg = cfg.ports[targetIf];
        const pObj = findPort(lab, devId, targetIf);
        const up = isPortLinkUp(lab, pObj);
        return [
          `${pCfg.fullName} is ${!pCfg.adminUp ? 'administratively down' : (up ? 'up' : 'down')}, line protocol is ${up ? 'up (connected)' : 'down (notconnect)'}`,
          `  Hardware is ${cfg.type === 'switch' ? 'Fast Ethernet' : 'CN Gigabit Ethernet'}, address is ${pCfg.mac}`,
          pCfg.description ? `  Description: ${pCfg.description}` : null,
          pCfg.ip !== 'unassigned' ? `  Internet address is ${pCfg.ip}/${maskToCidr(pCfg.mask)}` : null,
          `  MTU 1500 bytes, BW ${cfg.type === 'switch' ? '100000' : '1000000'} Kbit/sec, DLY 100 usec`,
          `  Encapsulation ARPA, loopback not set`,
          `  ${pCfg.duplex}-duplex, ${pCfg.speed}-speed`,
        ].filter(Boolean).join('\n');
      }
      return '% Invalid input detected at \'^\' marker.';
    }

    // Default brief list for all interfaces
    const out: string[] = [];
    for (const pCfg of Object.values(cfg.ports)) {
      const pObj = findPort(lab, devId, pCfg.name);
      const up = isPortLinkUp(lab, pObj);
      out.push(`${pCfg.fullName} is ${!pCfg.adminUp ? 'administratively down' : (up ? 'up' : 'down')}, line protocol is ${up ? 'up' : 'down'}`);
      out.push(`  Hardware address is ${pCfg.mac}, MTU 1500 bytes`);
    }
    return out.join('\n');
  }

  if (sub === 'vlan') {
    if (cfg.type !== 'switch') return '% Invalid input detected at \'^\' marker.';
    const rows = [
      'VLAN Name                             Status    Ports',
      '---- -------------------------------- --------- -------------------------------',
    ];
    const vids = Object.keys(cfg.vlans).map(Number).sort((a, b) => a - b);
    for (const vid of vids) {
      const v = cfg.vlans[vid];
      const assigned = Object.values(cfg.ports)
        .filter(p => p.mode === 'access' && p.vlan === vid)
        .map(p => p.name)
        .join(', ');
      rows.push(
        String(vid).padEnd(5) +
        v.name.slice(0, 32).padEnd(33) +
        v.status.padEnd(10) +
        assigned
      );
    }
    return rows.join('\n');
  }

  if (sub === 'mac') {
    if (cfg.type !== 'switch') return '% Invalid input detected at \'^\' marker.';
    const rows = [
      '          Mac Address Table',
      '-------------------------------------------',
      'Vlan    Mac Address       Type        Ports',
      '----    -----------       --------    -----',
    ];
    for (const pCfg of Object.values(cfg.ports)) {
      const pObj = findPort(lab, devId, pCfg.name);
      if (!isPortLinkUp(lab, pObj)) continue;
      const peer = getPhysicalPeer(lab, devId, pCfg.name);
      if (!peer) continue;
      const vid = pCfg.mode === 'access' ? pCfg.vlan : pCfg.nativeVlan;
      const type = pCfg.portSecurity.sticky ? 'STATIC' : 'DYNAMIC';
      const endpoints = deviceKindOf(lab, peer.deviceId) === 'hub'
        ? collectHubEndpoints(lab, peer.deviceId).filter((ep) => ep.deviceId !== devId)
        : [peer];
      for (const ep of endpoints) {
        const pk = deviceKindOf(lab, ep.deviceId);
        let peerMac = '0050.56C0.0008';
        if (pk === 'router' || pk === 'switch') {
          peerMac = lab.configs[ep.deviceId].ports[ep.portName].mac;
        } else if (pk === 'wlc') {
          peerMac = lab.wireless.wlcs[ep.deviceId]?.ciscoMac ?? peerMac;
        } else if (pk === 'ap') {
          peerMac = lab.wireless.aps[ep.deviceId]?.ciscoMac ?? peerMac;
        } else if (pk === 'pc' || pk === 'laptop') {
          peerMac = lab.hosts[ep.deviceId]?.ciscoMac ?? peerMac;
        }
        rows.push(`${String(vid).padStart(4)}    ${peerMac.padEnd(18)}${type.padEnd(12)}${pCfg.name}`);
      }
    }
    return rows.join('\n');
  }

  if (sub === 'spanning-tree') {
    if (cfg.type !== 'switch') return '% Invalid input detected at \'^\' marker.';
    const rows = [
      'VLAN0001',
      '  Spanning tree enabled protocol ieee',
      `  Root ID    Priority    32769`,
      `             Address     ${cfg.baseMac}`,
      '             This bridge is the root',
      '  Bridge ID  Priority    32769  (priority 32768 sys-id-ext 1)',
      `             Address     ${cfg.baseMac}`,
      '',
      'Interface        Role Sts Cost      Prio.Nbr Type',
      '---------------- ---- --- --------- -------- --------------------------------',
    ];
    for (const pCfg of Object.values(cfg.ports)) {
      const pObj = findPort(lab, devId, pCfg.name);
      if (isPortLinkUp(lab, pObj) && (pCfg.vlan === 1 || pCfg.mode === 'trunk')) {
        const num = pCfg.name.split('/')[1];
        rows.push(`${pCfg.name.padEnd(17)}Desg FWD 19        128.${num.padEnd(5)}P2p`);
      }
    }
    return rows.join('\n');
  }

  if (sub === 'port-security') {
    if (cfg.type !== 'switch') return '% Invalid input detected at \'^\' marker.';
    const rows = [
      'Secure Port  MaxSecureAddr  CurrentAddr  SecurityViolation  Security Action',
      '                (Count)       (Count)          (Count)',
      '---------------------------------------------------------------------------',
    ];
    for (const pCfg of Object.values(cfg.ports)) {
      if (!pCfg.portSecurity.enabled) continue;
      const pObj = findPort(lab, devId, pCfg.name);
      const cur = isPortLinkUp(lab, pObj) ? 1 : 0;
      rows.push(
        pCfg.name.padEnd(13) +
        String(pCfg.portSecurity.maximum).padStart(10) +
        String(cur).padStart(14) +
        '0'.padStart(19) +
        '  ' + pCfg.portSecurity.violation
      );
    }
    return rows.join('\n');
  }

  if (sub === 'cdp') {
    const detail = args.some(a => a.toLowerCase().startsWith('det'));
    const neighbors: { localIf: string; peerHost: string; peerModel: string; peerCap: string; peerPort: string; peerIp: string; peerIos: string }[] = [];
    for (const pCfg of Object.values(cfg.ports)) {
      const pObj = findPort(lab, devId, pCfg.name);
      if (!isPortLinkUp(lab, pObj)) continue;
      const peer = getPhysicalPeer(lab, devId, pCfg.name);
      if (!peer) continue;
      const endpoints = deviceKindOf(lab, peer.deviceId) === 'hub'
        ? collectHubEndpoints(lab, peer.deviceId).filter((ep) => ep.deviceId !== devId)
        : [peer];
      for (const ep of endpoints) {
        const pk = deviceKindOf(lab, ep.deviceId);
        if (!pk || pk === 'pc' || pk === 'laptop' || pk === 'hub') continue;
        if (pk === 'wlc') {
          const wlc = lab.wireless.wlcs[ep.deviceId];
          if (!wlc) continue;
          neighbors.push({
            localIf: pCfg.name,
            peerHost: wlc.hostname,
            peerModel: wlc.model,
            peerCap: 'H',
            peerPort: ep.portName,
            peerIp: wlc.mgmtIp,
            peerIos: wlc.version,
          });
          continue;
        }
        if (pk === 'ap') {
          const ap = lab.wireless.aps[ep.deviceId];
          if (!ap) continue;
          neighbors.push({
            localIf: pCfg.name,
            peerHost: ap.name,
            peerModel: ap.model,
            peerCap: 'T I',
            peerPort: ep.portName,
            peerIp: ap.ip,
            peerIos: '15.3(3)JF',
          });
          continue;
        }
        const peerCfg = lab.configs[ep.deviceId];
        neighbors.push({
          localIf: pCfg.name,
          peerHost: peerCfg.hostname,
          peerModel: peerCfg.model,
          peerCap: peerCfg.type === 'router' ? 'R S I' : 'S I',
          peerPort: ep.portName,
          peerIp: peerCfg.type === 'router'
            ? peerCfg.ports[ep.portName].ip
            : (peerCfg.svis[1] ? peerCfg.svis[1].ip : 'unassigned'),
          peerIos: peerCfg.iosVersion,
        });
      }
    }
    if (detail) {
      if (!neighbors.length) return 'No CDP neighbors found.';
      return neighbors.map(n => [
        '-------------------------',
        `Device ID: ${n.peerHost}`,
        'Entry address(es):',
        `  IP address: ${n.peerIp}`,
        `Platform: cisco ${n.peerModel},  Capabilities: ${n.peerCap}`,
        `Interface: ${n.localIf},  Port ID (outgoing port): ${n.peerPort}`,
        'Holdtime : 154 sec',
        `Version : Cisco IOS Software, Version ${n.peerIos}`,
      ].join('\n')).join('\n');
    }
    const rows = [
      'Capability Codes: R - Router, T - Trans Bridge, B - Source Route Bridge',
      '                  S - Switch, H - Host, I - IGMP, r - Repeater',
      '',
      'Device ID        Local Intrfce     Holdtme    Capability  Platform  Port ID',
    ];
    for (const n of neighbors) {
      rows.push(
        n.peerHost.padEnd(17) +
        n.localIf.padEnd(18) +
        '154'.padEnd(11) +
        n.peerCap.padEnd(12) +
        n.peerModel.slice(0, 9).padEnd(10) +
        n.peerPort
      );
    }
    return rows.join('\n');
  }

  if (sub === 'arp') {
    const rows = ['Protocol  Address          Age (min)  Hardware Addr   Type   Interface'];
    if (cfg.type === 'router') {
      for (const pCfg of Object.values(cfg.ports)) {
        if (pCfg.ip !== 'unassigned' && pCfg.adminUp) {
          rows.push(`Internet  ${pCfg.ip.padEnd(17)}-          ${pCfg.mac}  ARPA   ${pCfg.fullName}`);
        }
      }
      if (devId === 'router' && lab.network.pcToRouter) {
        rows.push(`Internet  ${'192.168.1.10'.padEnd(17)}2          0050.56C0.0008  ARPA   GigabitEthernet0/1`);
      }
      if (devId === 'router' && lab.network.switchToRouter && cfg.ports['Gig0/1'].adminUp) {
        for (const [wlcId, wlc] of Object.entries(lab.wireless.wlcs)) {
          if (lab.network.wlcConnectedIds[wlcId]) {
            rows.push(`Internet  ${wlc.mgmtIp.padEnd(17)}1          ${wlc.ciscoMac}  ARPA   GigabitEthernet0/1`);
          }
        }
        for (const [apId, ap] of Object.entries(lab.wireless.aps)) {
          if (lab.network.apConnectedIds[apId]) {
            rows.push(`Internet  ${ap.ip.padEnd(17)}1          ${ap.ciscoMac}  ARPA   GigabitEthernet0/1`);
          }
        }
        for (const [lapId, connected] of Object.entries(lab.network.laptopConnectedIds)) {
          const lapHost = lab.hosts[lapId];
          if (connected && lapHost) {
            rows.push(`Internet  ${lapHost.ip.padEnd(17)}1          ${lapHost.ciscoMac}  ARPA   GigabitEthernet0/1`);
          }
        }
      }
    } else {
      for (const svi of Object.values(cfg.svis)) {
        if (svi.ip !== 'unassigned' && svi.adminUp) {
          rows.push(`Internet  ${svi.ip.padEnd(17)}-          ${cfg.baseMac}  ARPA   ${svi.name}`);
        }
      }
    }
    return rows.join('\n');
  }

  return '% Invalid input detected at \'^\' marker.';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** IOS lease-expiration style, e.g. "Dec 11 2026 10:15 AM". */
function formatLeaseDate(ms: number) {
  const d = new Date(ms);
  const h = d.getHours();
  const hh = String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2, '0')} ${d.getFullYear()} ${hh}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
}
