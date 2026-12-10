import { saveStartup } from '../network/lab'
import { hostInfo, hubNeighbors, sameNet, switchVlanNeighbors } from '../network/reach'
import { findPort, isPortLinkUp, vlanAllowedOnSwitchPort } from '../network/topology'
import { emitTraffic } from '../network/traffic'
import type { DevId, Lab } from '../network/types'
import { buildRunningConfig } from './running-config'
import { executeShowCommand } from './show'
import { applyPipeFilter, isValidIPv4, matchAbbrev } from './utils'

export function runExecCommand(lab: Lab, devId: DevId, fullCmd: string) {
  const cfg = lab.configs[devId];
  let cmdPart = fullCmd;
  let pipePart = null;
  const pipeIdx = fullCmd.indexOf('|');
  if (pipeIdx !== -1) {
    cmdPart = fullCmd.slice(0, pipeIdx).trim();
    pipePart = fullCmd.slice(pipeIdx + 1).trim();
  }
  const tokens = cmdPart.split(/\s+/);
  const isPriv = lab.console.mode === 'priv';

  const cmds = isPriv
    ? ['show', 'configure', 'disable', 'exit', 'logout', 'ping', 'traceroute', 'copy', 'write', 'erase', 'reload', 'clear', 'terminal']
    : ['enable', 'show', 'exit', 'logout', 'ping', 'traceroute', 'terminal'];

  const verb = matchAbbrev(tokens[0], cmds);
  if (verb === '__AMBIGUOUS__') return `% Ambiguous command:  "${cmdPart}"`;
  if (!verb) return `% Unknown command or computer name, or unable to find computer address`;

  if (verb === 'enable') {
    if (cfg.enableSecret || cfg.enablePassword) {
      lab.console.awaitingPassword = 'enable';
      return '';
    }
    lab.console.mode = 'priv';
    return '';
  }
  if (verb === 'disable') {
    lab.console.mode = 'user';
    return '';
  }
  if (verb === 'exit' || verb === 'logout') {
    lab.console.mode = 'user';
    return '';
  }
  if (verb === 'terminal') {
    return '';
  }
  if (verb === 'show') {
    const res = executeShowCommand(lab, devId, tokens.slice(1));
    return pipePart ? applyPipeFilter(res, pipePart) : res;
  }
  if (verb === 'configure') {
    const arg = tokens[1] ? matchAbbrev(tokens[1], ['terminal']) : 'terminal';
    if (arg === 'terminal') {
      lab.console.mode = 'config';
      return 'Enter configuration commands, one per line.  End with CNTL/Z.';
    }
    return '% Invalid input detected at \'^\' marker.';
  }
  if (verb === 'write') {
    const sub = tokens[1] ? matchAbbrev(tokens[1], ['memory', 'erase']) : 'memory';
    if (sub === 'erase') {
      lab.console.awaitingConfirm = 'erase';
      return '';
    }
    saveStartup(lab, devId, buildRunningConfig(lab, devId));
    return 'Building configuration...\n[OK]';
  }
  if (verb === 'copy') {
    if (tokens.length >= 3 && tokens[1].toLowerCase().startsWith('run') && tokens[2].toLowerCase().startsWith('st')) {
      lab.console.awaitingConfirm = 'copy';
      return '';
    }
    return '% Incomplete command.';
  }
  if (verb === 'erase') {
    if (tokens[1] && tokens[1].toLowerCase().startsWith('st')) {
      lab.console.awaitingConfirm = 'erase';
      return '';
    }
    return '% Incomplete command.';
  }
  if (verb === 'reload') {
    lab.console.awaitingConfirm = 'reload';
    return '';
  }
  if (verb === 'clear') {
    return '';
  }
  if (verb === 'ping') {
    const target = tokens[1];
    if (!target || !isValidIPv4(target)) return '% Incomplete command.';
    let reachable = false;
    // Self interface IP check
    for (const p of Object.values(cfg.ports)) {
      if (p.ip === target && p.adminUp) reachable = true;
    }
    if (cfg.type === 'switch') {
      for (const svi of Object.values(cfg.svis)) {
        if (svi.ip === target && svi.adminUp) reachable = true;
      }
      const s1 = cfg.svis[1];
      if (!reachable && s1?.adminUp && sameNet(s1.ip, target, s1.mask)) {
        if (devId === 'switch' && target === '192.168.1.1' && lab.network.switchToRouter) reachable = true;
        else if (devId === 'switch' && target === '192.168.1.10' && lab.network.pcToSwitch) reachable = true;
        else reachable = switchVlanNeighbors(lab, devId, 1).some((n) => n.ip === target);
      }
    } else {
      for (const p of Object.values(cfg.ports)) {
        if (!p.adminUp || !sameNet(p.ip, target, p.mask)) continue;
        const link = findPort(lab, devId, p.name);
        if (!link?.peer || !isPortLinkUp(lab, link)) continue;
        if (['pc', 'laptop'].includes(lab.devices[link.peer.deviceId]?.kind ?? '')) {
          const h = hostInfo(lab, link.peer.deviceId);
          if (h.ip === target && sameNet(p.ip, h.ip, h.mask)) reachable = true;
        } else if (lab.devices[link.peer.deviceId]?.kind === 'switch') {
          const swId = link.peer.deviceId;
          const swCfg = lab.configs[swId];
          const swPort = swCfg.ports[link.peer.portName];
          const vids = Object.keys(swCfg.vlans).map(Number);
          for (const vid of vids) {
            if (!vlanAllowedOnSwitchPort(swPort, vid)) continue;
            if (switchVlanNeighbors(lab, swId, vid).some((n) => n.ip === target)) reachable = true;
          }
        } else if (lab.devices[link.peer.deviceId]?.kind === 'hub') {
          if (hubNeighbors(lab, link.peer.deviceId, devId).some((n) => n.ip === target)) reachable = true;
        }
      }
      if (target === '203.0.113.1' && cfg.ports['Gig0/0'].adminUp) reachable = true;
      if (target === '8.8.8.8' && cfg.ports['Gig0/0'].adminUp && cfg.staticRoutes.some(r => r.dest === '0.0.0.0')) reachable = true;
    }

    for (let i = 0; i < 3; i++) {
      emitTraffic({
        kind: reachable ? 'icmp-req' : 'icmp-fail',
        fromDeviceId: devId,
        targetIp: target,
        roundTrip: reachable,
        delay: i * 0.22,
      })
    }

    const seq = reachable ? '!!!!!' : '.....';
    const pct = reachable ? '100 percent (5/5), round-trip min/avg/max = 1/2/4 ms' : '0 percent (0/5)';
    return [
      `Type escape sequence to abort.`,
      `Sending 5, 100-byte ICMP Echos to ${target}, timeout is 2 seconds:`,
      seq,
      `Success rate is ${pct}`,
    ].join('\n');
  }
  if (verb === 'traceroute') {
    const target = tokens[1];
    if (!target || !isValidIPv4(target)) return '% Incomplete command.';
    const routed = cfg.type === 'router' && cfg.ports['Gig0/0'].adminUp && (target === '8.8.8.8' || target === '203.0.113.1');
    for (let i = 0; i < 2; i++) {
      emitTraffic({ kind: 'tracert', fromDeviceId: devId, targetIp: target, roundTrip: routed, delay: i * 0.28 })
    }
    if (routed) {
      return `Type escape sequence to abort.\nTracing the route to ${target}\n  1 203.0.113.1 4 msec 2 msec 2 msec${target === '8.8.8.8' ? '\n  2 8.8.8.8 11 msec 9 msec 10 msec' : ''}`;
    }
    return `Type escape sequence to abort.\nTracing the route to ${target}\n  1  *  *  *`;
  }
  return '';
}
