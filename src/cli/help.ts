import type { DevId, Lab } from '../network/types'

export function getContextHelp(lab: Lab, devId: DevId) {
  const m = lab.console.mode;
  if (m === 'user') {
    return [
      'Exec commands:',
      '  enable            Turn on privileged commands',
      '  exit              Exit from the EXEC',
      '  ping              Send echo messages',
      '  show              Show running system information',
      '  traceroute        Trace route to destination',
    ].join('\n');
  }
  if (m === 'priv') {
    return [
      'Exec commands:',
      '  clear             Reset functions',
      '  configure         Enter configuration mode',
      '  copy              Copy from one file to another',
      '  disable           Turn off privileged commands',
      '  erase             Erase a filesystem',
      '  exit              Exit from the EXEC',
      '  ping              Send echo messages',
      '  reload            Halt and perform a cold restart',
      '  show              Show running system information',
      '  traceroute        Trace route to destination',
      '  write             Write running configuration to memory',
    ].join('\n');
  }
  if (m === 'config') {
    const base = [
      'Configure commands:',
      '  access-list       Add an access list entry',
      '  banner            Define a login banner',
      '  do                To run exec commands in config mode',
      '  enable            Modify enable password parameters',
      '  end               Exit from configure mode',
      '  exit              Exit from configure mode',
      '  hostname          Set system\'s network name',
      '  interface         Select an interface to configure',
      '  ip                Global IP configuration subcommands',
      '  line              Configure a terminal line',
      '  no                Negate a command or set its defaults',
      '  service           Modify use of network based services',
    ];
    if (lab.configs[devId].type === 'switch') base.push('  vlan              Vlan commands');
    return base.join('\n');
  }
  if (m === 'if' || m === 'if-range') {
    const base = [
      'Interface configuration commands:',
      '  description       Interface specific description',
      '  do                To run exec commands in config mode',
      '  duplex            Configure duplex operation',
      '  end               Exit from configure mode',
      '  exit              Exit from interface configuration mode',
      '  ip                Interface Internet Protocol config commands',
      '  no                Negate a command or set its defaults',
      '  shutdown          Shutdown the selected interface',
      '  speed             Configure speed operation',
    ];
    if (lab.configs[devId].type === 'switch') base.push('  switchport        Set switching mode characteristics');
    return base.join('\n');
  }
  if (m === 'vlan') {
    return ['VLAN configuration commands:', '  exit              Apply changes and exit', '  name              Ascii name of the VLAN'].join('\n');
  }
  if (m === 'line') {
    return [
      'Line configuration commands:',
      '  exec-timeout      Set the EXEC timeout',
      '  exit              Exit from line configuration mode',
      '  logging           Modify message logging facilities',
      '  login             Enable password checking',
      '  password          Set a password',
      '  transport         Define transport protocols for line',
    ].join('\n');
  }
  if (m === 'dhcp') {
    return [
      'DHCP pool configuration commands:',
      '  default-router    Default routers',
      '  dns-server        DNS servers',
      '  domain-name       Domain name',
      '  exit              Exit from DHCP pool configuration mode',
      '  network           Network number and mask',
    ].join('\n');
  }
  return '';
}
