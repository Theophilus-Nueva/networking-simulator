import type { DevId, Lab } from '../network/types'

export function buildRunningConfig(lab: Lab, devId: DevId) {
  const cfg = lab.configs[devId];
  const out = [
    'Building configuration...',
    '',
    'Current configuration : 1842 bytes',
    '!',
    `version ${cfg.iosVersion.split('(')[0]}`,
    'no service timestamps log datetime msec',
    'no service timestamps debug datetime msec',
    cfg.servicePasswordEncryption ? 'service password-encryption' : 'no service password-encryption',
    '!',
    `hostname ${cfg.hostname}`,
    '!',
  ];

  if (cfg.enableSecret) out.push(`enable secret 5 $1$mERr$9cTjUIEqNGurQiFU.ZeCi1`);
  if (cfg.enablePassword) out.push(`enable password ${cfg.servicePasswordEncryption ? '7 0822455D0A16' : cfg.enablePassword}`);
  if (!cfg.ipDomainLookup) out.push('no ip domain-lookup');
  if (cfg.domainName) out.push(`ip domain-name ${cfg.domainName}`);
  out.push('!');

  const users = Object.entries(cfg.users);
  for (const [name, u] of users) {
    const priv = u.privilege !== 1 ? ` privilege ${u.privilege}` : '';
    const pw = u.secret
      ? `secret 5 ${md5CryptLike(u.password)}`
      : `password ${cfg.servicePasswordEncryption ? '7 0822455D0A16' : `0 ${u.password}`}`;
    out.push(`username ${name}${priv} ${pw}`);
  }
  if (users.length) out.push('!');

  const ssh: string[] = [];
  if (cfg.sshVersion) ssh.push(`ip ssh version ${cfg.sshVersion}`);
  if (cfg.sshTimeout !== 120) ssh.push(`ip ssh time-out ${cfg.sshTimeout}`);
  if (cfg.sshRetries !== 3) ssh.push(`ip ssh authentication-retries ${cfg.sshRetries}`);
  if (ssh.length) out.push(...ssh, '!');

  if (cfg.type === 'router') {
    for (const ex of cfg.dhcpExcluded) {
      out.push(`ip dhcp excluded-address ${ex}`);
    }
    for (const [poolName, pool] of Object.entries(cfg.dhcpPools)) {
      out.push(`ip dhcp pool ${poolName}`);
      if (pool.network) out.push(` network ${pool.network} ${pool.mask}`);
      if (pool.defaultRouter) out.push(` default-router ${pool.defaultRouter}`);
      if (pool.dnsServer) out.push(` dns-server ${pool.dnsServer}`);
      if (pool.domainName) out.push(` domain-name ${pool.domainName}`);
      out.push('!');
    }
  }

  for (const pCfg of Object.values(cfg.ports)) {
    out.push(`interface ${pCfg.fullName}`);
    if (pCfg.description) out.push(` description ${pCfg.description}`);
    if (cfg.type === 'switch') {
      if (pCfg.mode === 'trunk') {
        out.push(' switchport mode trunk');
        if (pCfg.nativeVlan !== 1) out.push(` switchport trunk native vlan ${pCfg.nativeVlan}`);
        if (pCfg.allowedVlans !== '1-4094') out.push(` switchport trunk allowed vlan ${pCfg.allowedVlans}`);
      } else {
        if (pCfg.vlan !== 1) out.push(` switchport access vlan ${pCfg.vlan}`);
        out.push(' switchport mode access');
      }
      if (pCfg.portSecurity.enabled) {
        out.push(' switchport port-security');
        if (pCfg.portSecurity.maximum !== 1) out.push(` switchport port-security maximum ${pCfg.portSecurity.maximum}`);
        if (pCfg.portSecurity.violation !== 'shutdown') out.push(` switchport port-security violation ${pCfg.portSecurity.violation}`);
        if (pCfg.portSecurity.sticky) out.push(' switchport port-security mac-address sticky');
      }
    } else {
      if (pCfg.ip !== 'unassigned') out.push(` ip address ${pCfg.ip} ${pCfg.mask}`);
      else out.push(' no ip address');
      if (pCfg.aclIn) out.push(` ip access-group ${pCfg.aclIn} in`);
      if (pCfg.aclOut) out.push(` ip access-group ${pCfg.aclOut} out`);
    }
    if (pCfg.duplex !== 'auto') out.push(` duplex ${pCfg.duplex}`);
    if (pCfg.speed !== 'auto') out.push(` speed ${pCfg.speed}`);
    if (!pCfg.adminUp) out.push(' shutdown');
    out.push('!');
  }

  if (cfg.type === 'switch') {
    for (const [vid, svi] of Object.entries(cfg.svis)) {
      out.push(`interface Vlan${vid}`);
      if (svi.description) out.push(` description ${svi.description}`);
      if (svi.ip !== 'unassigned') out.push(` ip address ${svi.ip} ${svi.mask}`);
      else out.push(' no ip address');
      if (!svi.adminUp) out.push(' shutdown');
      out.push('!');
    }
    if (cfg.defaultGateway) out.push(`ip default-gateway ${cfg.defaultGateway}\n!`);
  } else {
    for (const r of cfg.staticRoutes) {
      out.push(`ip route ${r.dest} ${r.mask} ${r.nextHop}`);
    }
    if (cfg.staticRoutes.length) out.push('!');
  }

  for (const [aclId, entries] of Object.entries(cfg.acls)) {
    for (const entry of entries) {
      out.push(`access-list ${aclId} ${entry}`);
    }
  }
  if (Object.keys(cfg.acls).length) out.push('!');

  if (cfg.bannerMotd) {
    out.push(`banner motd ^C${cfg.bannerMotd}^C`);
    out.push('!');
  }

  for (const [lineKey, lCfg] of Object.entries(cfg.lines)) {
    out.push(`line ${lineKey.replace('console', 'con')}`);
    if (lCfg.execTimeout !== '10 0') out.push(` exec-timeout ${lCfg.execTimeout}`);
    if (lCfg.password) out.push(` password ${cfg.servicePasswordEncryption ? '7 0822455D0A16' : lCfg.password}`);
    if (lCfg.loggingSync) out.push(' logging synchronous');
    if (lCfg.login) out.push(lCfg.loginLocal ? ' login local' : ' login');
    if (lCfg.transportInput !== 'all') out.push(` transport input ${lCfg.transportInput}`);
  }
  out.push('!');
  out.push('end');
  return out.join('\n');
}

/** A stable stand-in for an IOS type 5 (MD5-crypt) hash, so each secret shows its own string. */
function md5CryptLike(password: string) {
  const abc = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  let h = 2166136261;
  let out = '';
  for (let i = 0; i < 26; i++) {
    h ^= password.charCodeAt(i % Math.max(1, password.length)) + i * 31;
    h = Math.imul(h, 16777619) >>> 0;
    out += abc[h % 64];
  }
  return '$1$' + out.slice(0, 4) + '$' + out.slice(4);
}
