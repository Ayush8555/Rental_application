import { isIP } from 'node:net';

// Shared reading of IP addresses and CIDRs for the admin allow-list, so the
// start-up check (config/env.ts) and the request check (admin-session.ts) see
// the same thing.

export interface AllowEntry {
  type: 'ipv4' | 'ipv6';
  addr: string;
  bits: number;
}

/** The 8 groups of an IPv6 address as numbers (an IPv4 tail counts as 2). Null if not IPv6. */
function groups6(addr: string): number[] | null {
  if (isIP(addr) !== 6) return null;
  let text = addr.toLowerCase();
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (v4) {
    const [a, b, c, d] = v4[1]!.split('.').map(Number) as [number, number, number, number];
    text = `${text.slice(0, -v4[1]!.length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head = '', tail] = text.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined && tail ? tail.split(':') : [];
  const fill = tail !== undefined ? 8 - h.length - t.length : 0;
  const all = [...h, ...Array(fill).fill('0'), ...t];
  return all.length === 8 ? all.map((g) => parseInt(g, 16)) : null;
}

/** An IPv6 address that only carries an IPv4 one (::ffff:a.b.c.d mapped, or ::a.b.c.d compatible). */
function embeddedV4(g: number[]): string | null {
  const zero5 = g.slice(0, 5).every((x) => x === 0);
  const mapped = zero5 && g[5] === 0xffff;
  const compatible = zero5 && g[5] === 0 && (g[6]! > 0 || g[7]! > 1);
  if (!mapped && !compatible) return null;
  return [g[6]! >> 8, g[6]! & 255, g[7]! >> 8, g[7]! & 255].join('.');
}

/**
 * Reads one entry ("192.0.2.10", "198.51.100.0/24", "2001:db8::/48").
 * IPv4-mapped and IPv4-compatible IPv6 entries are turned into the IPv4 they
 * carry (::ffff:0:0/96 is 0.0.0.0/0), so they cannot open all of IPv4 by the back door.
 */
export function parseAllowEntry(entry: string): AllowEntry | null {
  const parts = entry.trim().split('/');
  if (parts.length > 2) return null;
  const [addr = '', rawBits] = parts;
  if (rawBits !== undefined && !/^\d{1,3}$/.test(rawBits)) return null;
  const v = isIP(addr);
  if (v === 4) {
    const bits = rawBits === undefined ? 32 : Number(rawBits);
    return bits <= 32 ? { type: 'ipv4', addr, bits } : null;
  }
  if (v !== 6) return null;
  const bits = rawBits === undefined ? 128 : Number(rawBits);
  if (bits > 128) return null;
  const g = groups6(addr);
  if (!g) return null;
  const v4 = embeddedV4(g);
  if (v4) return { type: 'ipv4', addr: v4, bits: Math.max(0, bits - 96) };
  return { type: 'ipv6', addr, bits };
}

/**
 * True when an entry is not valid or covers too much to be an office or VPN
 * range: IPv4 wider than /16, IPv6 outside global unicast (2000::/3) or wider
 * than /32 (/48 inside the Teredo and 6to4 tunnel ranges). The IPv6 loopback ::1 is allowed (local testing).
 */
export function tooBroadEntry(entry: string): boolean {
  const e = parseAllowEntry(entry);
  if (!e) return true;
  if (e.type === 'ipv4') return e.bits < 16 || e.addr === '0.0.0.0';
  const g = groups6(e.addr)!;
  if (g.every((x, k) => (k < 7 ? x === 0 : x === 1))) return e.bits !== 128;
  if (g[0]! >> 13 !== 1) return true;
  // Teredo (2001::/32) and 6to4 (2002::/16) wrap IPv4 traffic from anywhere:
  // only a /48 or narrower inside them can be an office.
  const tunnel = (g[0] === 0x2001 && g[1] === 0) || g[0] === 0x2002;
  if (tunnel) return e.bits < 48;
  return e.bits < 32;
}

/** The client address as the list sees it: an IPv4-mapped IPv6 address is its IPv4. */
export function clientAddress(ip: string): { type: 'ipv4' | 'ipv6'; addr: string } | null {
  const v = isIP(ip);
  if (v === 4) return { type: 'ipv4', addr: ip };
  if (v !== 6) return null;
  const g = groups6(ip);
  const v4 = g ? embeddedV4(g) : null;
  return v4 ? { type: 'ipv4', addr: v4 } : { type: 'ipv6', addr: ip };
}
