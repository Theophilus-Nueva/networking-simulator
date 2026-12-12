import type { DevId, DeviceConfig, Lab, PortConfig } from '../network/types'
import { isValidIPv4, matchAbbrev, parseInterfaceRange, resolveInterfaceName } from './utils'

export function runGlobalConfigCommand(lab: Lab, devId: DevId, isNo: boolean, tokens: string[], rawCmd: string) {
  const cfg = lab.configs[devId];
  const cmds = ['hostname', 'interface', 'vlan', 'line', 'ip', 'enable', 'service', 'banner', 'access-list', 'username', 'crypto', 'exit', 'end'];
  const verb = matchAbbrev(tokens[0], cmds);
  if (!verb || verb === '__AMBIGUOUS__') return '% Invalid input detected at \'^\' marker.';

  if (verb === 'username') return runUsernameCommand(cfg, isNo, tokens);
  if (verb === 'crypto') return runCryptoCommand(lab, cfg, isNo, tokens);

  if (verb === 'exit' || verb === 'end') {
    lab.console.mode = 'priv';
    return '%SYS-5-CONFIG_I: Configured from console by console';
  }

  if (verb === 'hostname') {
    if (isNo) {
      cfg.hostname = cfg.type === 'switch' ? 'Switch' : 'Router';
      return '';
    }
    if (!tokens[1]) return '% Incomplete command.';
    cfg.hostname = tokens[1].slice(0, 20);
    return '';
  }

  if (verb === 'enable') {
    const sub = matchAbbrev(tokens[1], ['secret', 'password']);
    if (!sub) return '% Invalid input detected at \'^\' marker.';
    if (isNo) {
      if (sub === 'secret') cfg.enableSecret = '';
      else cfg.enablePassword = '';
      return '';
    }
    if (!tokens[2]) return '% Incomplete command.';
    if (sub === 'secret') cfg.enableSecret = tokens.slice(2).join(' ');
    else cfg.enablePassword = tokens.slice(2).join(' ');
    return '';
  }

  if (verb === 'service') {
    if (tokens[1] && tokens[1].toLowerCase().startsWith('pass')) {
      cfg.servicePasswordEncryption = !isNo;
      return '';
    }
    return '% Invalid input detected at \'^\' marker.';
  }

  if (verb === 'banner') {
    if (isNo) {
      cfg.bannerMotd = '';
      return '';
    }
    const m = rawCmd.match(/banner\s+motd\s+(.)(.*)\1/i);
    if (m) {
      cfg.bannerMotd = m[2];
      return '';
    }
    if (tokens.length >= 3) {
      cfg.bannerMotd = tokens.slice(2).join(' ');
      return '';
    }
    return '% Incomplete command.';
  }

  if (verb === 'vlan') {
    if (cfg.type !== 'switch') return '% Invalid input detected at \'^\' marker.';
    const vid = Number(tokens[1]);
    if (!Number.isInteger(vid) || vid < 1 || vid > 4094) return '% Invalid VLAN ID.';
    if (isNo) {
      if (vid === 1) return 'Default VLAN 1 may not be deleted.';
      delete cfg.vlans[vid];
      return '';
    }
    if (!cfg.vlans[vid]) {
      cfg.vlans[vid] = { name: `VLAN${String(vid).padStart(4, '0')}`, status: 'active' };
    }
    lab.console.selectedVlan = vid;
    lab.console.mode = 'vlan';
    return '';
  }

  if (verb === 'interface') {
    if (tokens.length < 2) return '% Incomplete command.';
    if (tokens[1].toLowerCase().startsWith('ran')) {
      const list = parseInterfaceRange(lab, devId, tokens.slice(2).join(' '));
      if (!list.length) return '% Invalid input detected at \'^\' marker.';
      lab.console.selectedIfs = list;
      lab.console.mode = 'if-range';
      return '';
    }
    const target = resolveInterfaceName(lab, devId, tokens.slice(1).join(''));
    if (!target) return '% Invalid interface type and number';
    if (target.startsWith('Vlan') && cfg.type === 'switch') {
      const vid = Number(target.slice(4));
      if (!cfg.svis[vid]) {
        cfg.svis[vid] = { name: `Vlan${vid}`, adminUp: true, ip: 'unassigned', mask: '', description: '' };
      }
    }
    lab.console.selectedIfs = [target];
    lab.console.mode = 'if';
    return '';
  }

  if (verb === 'line') {
    if (tokens.length < 3) return '% Incomplete command.';
    const lType = matchAbbrev(tokens[1], ['console', 'vty']);
    if (!lType || lType === '__AMBIGUOUS__') return '% Invalid input detected at \'^\' marker.';
    const key = lType === 'console' ? 'console 0' : (cfg.type === 'switch' ? 'vty 0 15' : 'vty 0 4');
    lab.console.selectedLine = key;
    lab.console.mode = 'line';
    return '';
  }

  if (verb === 'access-list') {
    const id = Number(tokens[1]);
    if (!Number.isInteger(id) || id < 1 || id > 199) return '% Invalid access-list number.';
    if (isNo) {
      delete cfg.acls[id];
      return '';
    }
    if (tokens.length < 4) return '% Incomplete command.';
    if (!cfg.acls[id]) cfg.acls[id] = [];
    cfg.acls[id].push(tokens.slice(2).join(' '));
    return '';
  }

  if (verb === 'ip') {
    if (tokens.length < 2) return '% Incomplete command.';
    const sub = matchAbbrev(tokens[1], ['default-gateway', 'route', 'dhcp', 'domain-lookup', 'domain-name', 'ssh']);
    if (!sub || sub === '__AMBIGUOUS__') return '% Invalid input detected at \'^\' marker.';

    if (sub === 'domain-name') {
      if (isNo) { cfg.domainName = ''; return ''; }
      if (!tokens[2]) return '% Incomplete command.';
      cfg.domainName = tokens[2];
      return '';
    }
    if (sub === 'ssh') return runIpSshCommand(cfg, isNo, tokens.slice(2));

    if (sub === 'domain-lookup') {
      cfg.ipDomainLookup = !isNo;
      return '';
    }
    if (sub === 'default-gateway') {
      if (isNo) { cfg.defaultGateway = ''; return ''; }
      if (!tokens[2] || !isValidIPv4(tokens[2])) return '% Invalid IP address.';
      cfg.defaultGateway = tokens[2];
      return '';
    }
    if (sub === 'route') {
      if (cfg.type !== 'router') return '% Invalid input detected at \'^\' marker.';
      if (tokens.length < 5 || !isValidIPv4(tokens[2]) || !isValidIPv4(tokens[3])) {
        return '% Invalid input detected at \'^\' marker.';
      }
      const [dest, mask, nextHop] = [tokens[2], tokens[3], tokens[4]];
      if (isNo) {
        cfg.staticRoutes = cfg.staticRoutes.filter(r => !(r.dest === dest && r.mask === mask && r.nextHop === nextHop));
      } else {
        if (!cfg.staticRoutes.some(r => r.dest === dest && r.mask === mask && r.nextHop === nextHop)) {
          cfg.staticRoutes.push({ dest, mask, nextHop });
        }
      }
      return '';
    }
    if (sub === 'dhcp') {
      if (cfg.type !== 'router') return '% Invalid input detected at \'^\' marker.';
      const dSub = matchAbbrev(tokens[2], ['pool', 'excluded-address']);
      if (dSub === 'excluded-address') {
        if (!tokens[3] || !isValidIPv4(tokens[3])) return '% Invalid IP address.';
        const entry = tokens.slice(3).join(' ');
        if (isNo) cfg.dhcpExcluded = cfg.dhcpExcluded.filter(e => e !== entry);
        else if (!cfg.dhcpExcluded.includes(entry)) cfg.dhcpExcluded.push(entry);
        return '';
      }
      if (dSub === 'pool') {
        if (!tokens[3]) return '% Incomplete command.';
        const poolName = tokens[3];
        if (isNo) { delete cfg.dhcpPools[poolName]; return ''; }
        if (!cfg.dhcpPools[poolName]) {
          cfg.dhcpPools[poolName] = { network: '', mask: '', defaultRouter: '', dnsServer: '', domainName: '' };
        }
        lab.console.selectedDhcpPool = poolName;
        lab.console.mode = 'dhcp';
        return '';
      }
    }
  }
  return '% Invalid input detected at \'^\' marker.';
}

export function runInterfaceConfigCommand(lab: Lab, devId: DevId, isNo: boolean, tokens: string[], rawCmd: string) {
  const cfg = lab.configs[devId];
  const cmds = ['shutdown', 'description', 'ip', 'switchport', 'duplex', 'speed', 'exit', 'end'];
  const verb = matchAbbrev(tokens[0], cmds);
  if (!verb || verb === '__AMBIGUOUS__') return '% Invalid input detected at \'^\' marker.';

  if (verb === 'exit') {
    lab.console.mode = 'config';
    lab.console.selectedIfs = [];
    return '';
  }
  if (verb === 'end') {
    lab.console.mode = 'priv';
    lab.console.selectedIfs = [];
    return '%SYS-5-CONFIG_I: Configured from console by console';
  }

  const logLines: string[] = [];
  for (const ifName of lab.console.selectedIfs) {
    const isSvi = ifName.startsWith('Vlan');
    const target = (isSvi ? cfg.svis[Number(ifName.slice(4))] : cfg.ports[ifName]) as PortConfig | undefined;
    if (!target) continue;

    if (verb === 'shutdown') {
      target.adminUp = isNo;
      logLines.push(`%LINK-5-CHANGED: Interface ${target.fullName || target.name}, changed state to ${isNo ? 'up' : 'administratively down'}`);
    } else if (verb === 'description') {
      target.description = isNo ? '' : rawCmd.replace(/^\s*(?:no\s+)?\S+\s*/i, '');
    } else if (verb === 'duplex') {
      if (isNo) target.duplex = 'auto';
      else if (['auto', 'full', 'half'].includes((tokens[1] || '').toLowerCase())) target.duplex = tokens[1].toLowerCase();
      else return '% Invalid input detected at \'^\' marker.';
    } else if (verb === 'speed') {
      if (isNo) target.speed = 'auto';
      else if (['auto', '10', '100', '1000'].includes((tokens[1] || '').toLowerCase())) target.speed = tokens[1].toLowerCase();
      else return '% Invalid input detected at \'^\' marker.';
    } else if (verb === 'ip') {
      const sub = matchAbbrev(tokens[1], ['address', 'access-group']);
      if (sub === 'address') {
        if (isNo) {
          target.ip = 'unassigned';
          target.mask = '';
        } else {
          if (tokens.length < 4 || !isValidIPv4(tokens[2]) || !isValidIPv4(tokens[3])) {
            return '% Invalid IP address or subnet mask.';
          }
          target.ip = tokens[2];
          target.mask = tokens[3];
        }
      } else if (sub === 'access-group' && cfg.type === 'router') {
        if (tokens.length < 4) return '% Incomplete command.';
        const dir = tokens[3].toLowerCase();
        if (dir === 'in') target.aclIn = isNo ? '' : tokens[2];
        else if (dir === 'out') target.aclOut = isNo ? '' : tokens[2];
        else return '% Invalid input detected at \'^\' marker.';
      } else {
        return '% Invalid input detected at \'^\' marker.';
      }
    } else if (verb === 'switchport') {
      if (cfg.type !== 'switch' || isSvi) return '% Command rejected: not a switchport.';
      const sSub = matchAbbrev(tokens[1], ['mode', 'access', 'trunk', 'port-security']);
      if (!sSub || sSub === '__AMBIGUOUS__') return '% Invalid input detected at \'^\' marker.';

      if (sSub === 'mode') {
        const mVal = matchAbbrev(tokens[2], ['access', 'trunk']);
        if (!mVal || mVal === '__AMBIGUOUS__') return '% Invalid input detected at \'^\' marker.';
        target.mode = isNo ? 'access' : (mVal as 'access' | 'trunk');
      } else if (sSub === 'access') {
        if (tokens[2] && tokens[2].toLowerCase().startsWith('vl')) {
          if (isNo) {
            target.vlan = 1;
          } else {
            const vid = Number(tokens[3]);
            if (!Number.isInteger(vid) || vid < 1 || vid > 4094) return '% Invalid VLAN ID.';
            if (!cfg.vlans[vid]) {
              cfg.vlans[vid] = { name: `VLAN${String(vid).padStart(4, '0')}`, status: 'active' };
              logLines.push(`% Access VLAN does not exist. Creating vlan ${vid}`);
            }
            target.vlan = vid;
          }
        }
      } else if (sSub === 'trunk') {
        const tSub = matchAbbrev(tokens[2], ['native', 'allowed']);
        if (tSub === 'native' && tokens[3] && tokens[3].toLowerCase().startsWith('vl')) {
          const vid = Number(tokens[4]);
          if (isNo) target.nativeVlan = 1;
          else if (Number.isInteger(vid) && vid >= 1 && vid <= 4094) target.nativeVlan = vid;
          else return '% Invalid VLAN ID.';
        } else if (tSub === 'allowed' && tokens[3] && tokens[3].toLowerCase().startsWith('vl')) {
          if (isNo) target.allowedVlans = '1-4094';
          else if (tokens[4]) target.allowedVlans = tokens.slice(4).join('');
        } else {
          return '% Invalid input detected at \'^\' marker.';
        }
      } else if (sSub === 'port-security') {
        if (tokens.length === 2) {
          target.portSecurity.enabled = !isNo;
        } else {
          const psSub = matchAbbrev(tokens[2], ['maximum', 'violation', 'mac-address']);
          if (psSub === 'maximum') {
            target.portSecurity.maximum = isNo ? 1 : (Number(tokens[3]) || 1);
          } else if (psSub === 'violation') {
            const vAct = matchAbbrev(tokens[3], ['protect', 'restrict', 'shutdown']);
            if (vAct) target.portSecurity.violation = isNo ? 'shutdown' : vAct;
          } else if (psSub === 'mac-address') {
            if (tokens[3] && tokens[3].toLowerCase().startsWith('st')) {
              target.portSecurity.sticky = !isNo;
            }
          }
        }
      }
    }
  }
  return logLines.join('\n');
}

export function runVlanConfigCommand(lab: Lab, devId: DevId, isNo: boolean, tokens: string[]) {
  const cfg = lab.configs[devId];
  const verb = matchAbbrev(tokens[0], ['name', 'exit', 'end']);
  if (verb === 'exit') { lab.console.mode = 'config'; return ''; }
  if (verb === 'end')  { lab.console.mode = 'priv'; return '%SYS-5-CONFIG_I: Configured from console by console'; }
  if (verb === 'name' && lab.console.selectedVlan) {
    if (isNo) cfg.vlans[lab.console.selectedVlan].name = `VLAN${String(lab.console.selectedVlan).padStart(4, '0')}`;
    else if (tokens[1]) cfg.vlans[lab.console.selectedVlan].name = tokens[1].slice(0, 32);
    else return '% Incomplete command.';
    return '';
  }
  return '% Invalid input detected at \'^\' marker.';
}

export function runLineConfigCommand(lab: Lab, devId: DevId, isNo: boolean, tokens: string[]) {
  const lCfg = lab.configs[devId].lines[lab.console.selectedLine ?? ''];
  const verb = matchAbbrev(tokens[0], ['password', 'login', 'logging', 'exec-timeout', 'transport', 'exit', 'end']);
  if (verb === 'exit') { lab.console.mode = 'config'; return ''; }
  if (verb === 'end')  { lab.console.mode = 'priv'; return '%SYS-5-CONFIG_I: Configured from console by console'; }
  if (!lCfg) return '';

  if (verb === 'password') {
    lCfg.password = isNo ? '' : tokens.slice(1).join(' ');
    return '';
  }
  if (verb === 'login') {
    lCfg.login = !isNo;
    const local = tokens[1] ? matchAbbrev(tokens[1], ['local']) : null;
    if (tokens[1] && local !== 'local') return '% Invalid input detected at \'^\' marker.';
    lCfg.loginLocal = !isNo && local === 'local';
    return '';
  }
  if (verb === 'logging' && tokens[1] && tokens[1].toLowerCase().startsWith('sy')) {
    lCfg.loggingSync = !isNo;
    return '';
  }
  if (verb === 'exec-timeout') {
    lCfg.execTimeout = isNo ? '10 0' : `${tokens[1] || '10'} ${tokens[2] || '0'}`;
    return '';
  }
  if (verb === 'transport' && tokens[1] && tokens[1].toLowerCase().startsWith('in')) {
    if (isNo) { lCfg.transportInput = 'all'; return ''; }
    const protos = tokens.slice(2).map((t) => matchAbbrev(t, ['all', 'none', 'ssh', 'telnet']));
    if (!protos.length) return '% Incomplete command.';
    if (protos.some((p) => !p || p === '__AMBIGUOUS__')) return '% Invalid input detected at \'^\' marker.';
    lCfg.transportInput = protos.join(' ');
    return '';
  }
  return '% Invalid input detected at \'^\' marker.';
}

export function runDhcpConfigCommand(lab: Lab, devId: DevId, isNo: boolean, tokens: string[]) {
  const pool = lab.configs[devId].dhcpPools[lab.console.selectedDhcpPool ?? ''];
  const verb = matchAbbrev(tokens[0], ['network', 'default-router', 'dns-server', 'domain-name', 'exit', 'end']);
  if (verb === 'exit') { lab.console.mode = 'config'; return ''; }
  if (verb === 'end')  { lab.console.mode = 'priv'; return '%SYS-5-CONFIG_I: Configured from console by console'; }
  if (!pool) return '';

  if (verb === 'network') {
    if (isNo) { pool.network = ''; pool.mask = ''; return ''; }
    if (!tokens[1] || !tokens[2] || !isValidIPv4(tokens[1]) || !isValidIPv4(tokens[2])) return '% Invalid network/mask.';
    pool.network = tokens[1];
    pool.mask = tokens[2];
    return '';
  }
  if (verb === 'default-router') {
    pool.defaultRouter = isNo ? '' : (tokens[1] || '');
    return '';
  }
  if (verb === 'dns-server') {
    pool.dnsServer = isNo ? '' : (tokens[1] || '');
    return '';
  }
  if (verb === 'domain-name') {
    pool.domainName = isNo ? '' : (tokens[1] || '');
    return '';
  }
  return '% Invalid input detected at \'^\' marker.';
}

/** `username <name> [privilege <0-15>] {secret|password} [0] <password>` and `no username <name>`. */
function runUsernameCommand(cfg: DeviceConfig, isNo: boolean, tokens: string[]) {
  const name = tokens[1];
  if (!name) return '% Incomplete command.';
  if (isNo) {
    delete cfg.users[name];
    return '';
  }
  let i = 2;
  let privilege = 1;
  if (matchAbbrev(tokens[i], ['privilege']) === 'privilege') {
    const level = Number(tokens[i + 1]);
    if (!Number.isInteger(level) || level < 0 || level > 15) return '% Invalid input detected at \'^\' marker.';
    privilege = level;
    i += 2;
  }
  const kind = matchAbbrev(tokens[i], ['secret', 'password']);
  if (!kind || kind === '__AMBIGUOUS__') return tokens[i] ? '% Invalid input detected at \'^\' marker.' : '% Incomplete command.';
  i += 1;
  if (tokens[i] === '0' && tokens[i + 1]) i += 1;
  const password = tokens.slice(i).join(' ');
  if (!password) return '% Incomplete command.';
  cfg.users[name] = { password, secret: kind === 'secret', privilege };
  return '';
}

/** `ip ssh version {1|2}`, `ip ssh time-out <s>`, `ip ssh authentication-retries <n>`. */
function runIpSshCommand(cfg: DeviceConfig, isNo: boolean, args: string[]) {
  const opt = matchAbbrev(args[0], ['version', 'time-out', 'authentication-retries']);
  if (!opt) return args[0] ? '% Invalid input detected at \'^\' marker.' : '% Incomplete command.';
  if (opt === '__AMBIGUOUS__') return `% Ambiguous command:  "ip ssh ${args.join(' ')}"`;
  const n = Number(args[1]);
  if (opt === 'version') {
    if (isNo) { cfg.sshVersion = 0; return ''; }
    if (n !== 1 && n !== 2) return args[1] ? '% Invalid input detected at \'^\' marker.' : '% Incomplete command.';
    if (n === 2 && cfg.rsaKeyBits < 768) {
      return 'Please create RSA keys (of atleast 768 bits size) to enable SSH v2.';
    }
    cfg.sshVersion = n;
    return '';
  }
  if (opt === 'time-out') {
    if (isNo) { cfg.sshTimeout = 120; return ''; }
    if (!Number.isInteger(n) || n < 1 || n > 120) return args[1] ? '% Invalid input detected at \'^\' marker.' : '% Incomplete command.';
    cfg.sshTimeout = n;
    return '';
  }
  if (isNo) { cfg.sshRetries = 3; return ''; }
  if (!Number.isInteger(n) || n < 0 || n > 5) return args[1] ? '% Invalid input detected at \'^\' marker.' : '% Incomplete command.';
  cfg.sshRetries = n;
  return '';
}

/** The name the device gives the RSA key pair: hostname.domain. */
export const rsaKeyName = (cfg: DeviceConfig) => `${cfg.hostname}.${cfg.domainName}`;

/** Creates the key pair and turns the SSH server on. Shared by the inline and prompted forms. */
export function generateRsaKeys(cfg: DeviceConfig, bits: number) {
  const hadKeys = cfg.rsaKeyBits > 0;
  cfg.rsaKeyBits = bits;
  if (bits < 768 && cfg.sshVersion === 2) cfg.sshVersion = 0;
  const lines = [
    `% Generating ${bits} bit RSA keys, keys will be non-exportable...[OK]`,
  ];
  if (!hadKeys) lines.push(`%SSH-5-ENABLED: SSH 1.99 has been enabled`);
  return lines.join('\n');
}

/** `crypto key generate rsa [general-keys] [modulus <360-4096>]` and `crypto key zeroize rsa`. */
function runCryptoCommand(lab: Lab, cfg: DeviceConfig, isNo: boolean, tokens: string[]) {
  if (isNo || matchAbbrev(tokens[1], ['key']) !== 'key') {
    return tokens[1] ? '% Invalid input detected at \'^\' marker.' : '% Incomplete command.';
  }
  const action = matchAbbrev(tokens[2], ['generate', 'zeroize']);
  if (!action || action === '__AMBIGUOUS__' || matchAbbrev(tokens[3], ['rsa']) !== 'rsa') {
    return tokens[3] || (tokens[2] && !action) ? '% Invalid input detected at \'^\' marker.' : '% Incomplete command.';
  }
  if (action === 'zeroize') {
    if (!cfg.rsaKeyBits) return '% No Signature RSA Keys found in configuration.';
    cfg.rsaKeyBits = 0;
    cfg.sshVersion = 0;
    return '% All RSA keys will be removed.\n%SSH-5-DISABLED: SSH 1.99 has been disabled';
  }
  const defaultName = cfg.type === 'switch' ? 'Switch' : 'Router';
  if (cfg.hostname === defaultName) return `% Please define a hostname other than ${defaultName}.`;
  if (!cfg.domainName) return '% Please define a domain-name first.';

  const rest = tokens.slice(4).map((t) => t.toLowerCase());
  const modIdx = rest.findIndex((t) => 'modulus'.startsWith(t) && t.length >= 2);
  const intro = `The name for the keys will be: ${rsaKeyName(cfg)}`;
  if (modIdx === -1) {
    lab.console.awaitingConfirm = 'rsa';
    return [
      intro,
      'Choose the size of the key modulus in the range of 360 to 4096 for your',
      '  General Purpose Keys. Choosing a key modulus greater than 512 may take',
      '  a few minutes.',
      '',
    ].join('\n');
  }
  const bits = Number(rest[modIdx + 1]);
  if (!Number.isInteger(bits) || bits < 360 || bits > 4096) return '% Invalid input detected at \'^\' marker.';
  return `${intro}\n\n${generateRsaKeys(cfg, bits)}`;
}
