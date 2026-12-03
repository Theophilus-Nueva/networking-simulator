import type { DevId, Lab } from '../network/types'

export function formatUptime(bootTime: number) {
  const sec = Math.max(1, Math.floor((Date.now() - bootTime) / 1000));
  const mins = Math.floor(sec / 60);
  const hrs = Math.floor(mins / 60);
  return `${hrs} hours, ${mins % 60} minutes, ${sec % 60} seconds`;
}

export function isValidIPv4(ip: string) {
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  return parts.every(p => /^\d+$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
}

export function maskToCidr(mask: string) {
  if (!isValidIPv4(mask)) return 24;
  return mask.split('.').reduce((acc, oct) => acc + Number(oct).toString(2).split('1').length - 1, 0);
}

export function computeNetworkAddr(ip: string, mask: string) {
  const a = ip.split('.').map(Number);
  const b = mask.split('.').map(Number);
  return a.map((v, i) => v & b[i]).join('.');
}

export function matchAbbrev(input: string | undefined, candidates: string[]): string | null {
  if (!input) return null;
  const low = input.toLowerCase();
  const exact = candidates.find(c => c.toLowerCase() === low);
  if (exact) return exact;
  const matches = candidates.filter(c => c.toLowerCase().startsWith(low));
  return matches.length === 1 ? matches[0] : (matches.length > 1 ? '__AMBIGUOUS__' : null);
}

export function resolveInterfaceName(lab: Lab, devId: DevId, rawStr: string) {
  const cfg = lab.configs[devId];
  const s = rawStr.toLowerCase().replace(/\s+/g, '');
  if (cfg.type === 'switch') {
    const mVlan = s.match(/^(?:vl|vla|vlan)(\d+)$/);
    if (mVlan) {
      const id = Number(mVlan[1]);
      if (id >= 1 && id <= 4094) return `Vlan${id}`;
    }
    const mFa = s.match(/^(?:f|fa|fas|fast|fastethernet)(?:0\/)?(\d+)$/);
    if (mFa) {
      const num = Number(mFa[1]);
      if (cfg.ports[`Fa0/${num}`]) return `Fa0/${num}`;
    }
  } else {
    const mGig = s.match(/^(?:g|gi|gig|giga|gigabit|gigabitethernet)(?:0\/)?(\d+)$/);
    if (mGig) {
      const num = Number(mGig[1]);
      if (cfg.ports[`Gig0/${num}`]) return `Gig0/${num}`;
    }
  }
  return null;
}

export function parseInterfaceRange(lab: Lab, devId: DevId, rawRange: string) {
  const results: string[] = [];
  const chunks = rawRange.split(',').map(c => c.trim()).filter(Boolean);
  for (const chunk of chunks) {
    const m = chunk.toLowerCase().match(/^(f|fa|fastethernet|g|gi|gig|gigabitethernet)\s*0\/(\d+)\s*-\s*(\d+)$/);
    if (m) {
      const prefix = lab.configs[devId].type === 'switch' ? 'Fa0/' : 'Gig0/';
      const start = Number(m[2]);
      const end = Number(m[3]);
      if (start <= end) {
        for (let i = start; i <= end; i++) {
          const name = `${prefix}${i}`;
          if (lab.configs[devId].ports[name]) results.push(name);
        }
      }
    } else {
      const single = resolveInterfaceName(lab, devId, chunk);
      if (single && lab.configs[devId].ports[single]) results.push(single);
    }
  }
  return [...new Set(results)];
}

export function applyPipeFilter(text: string, pipeStr: string) {
  if (!pipeStr) return text;
  const tokens = pipeStr.trim().split(/\s+/);
  const op = matchAbbrev(tokens[0], ['include', 'exclude', 'begin', 'section']);
  const pattern = tokens.slice(1).join(' ');
  if (!op || op === '__AMBIGUOUS__' || !pattern) return '% Invalid input detected at \'^\' marker.';
  let regex;
  try {
    regex = new RegExp(pattern, 'i');
  } catch {
    regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  const lines = text.split('\n');
  if (op === 'include') return lines.filter(l => regex.test(l)).join('\n');
  if (op === 'exclude') return lines.filter(l => !regex.test(l)).join('\n');
  if (op === 'begin') {
    const idx = lines.findIndex(l => regex.test(l));
    return idx === -1 ? '' : lines.slice(idx).join('\n');
  }
  if (op === 'section') {
    const out: string[] = [];
    let capturing = false;
    for (const l of lines) {
      if (!l.startsWith(' ') && regex.test(l)) {
        capturing = true;
        out.push(l);
      } else if (capturing) {
        if (l.startsWith(' ')) out.push(l);
        else capturing = false;
      }
    }
    return out.join('\n');
  }
  return text;
}
