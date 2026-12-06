import { isIP } from "node:net";
import {
  BLOCKED_HOSTNAMES,
  BLOCKED_HOSTNAME_SUFFIXES,
} from "@/lib/constants";

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) {
    return null;
  }
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isPrivateIpv4(octets: [number, number, number, number]): boolean {
  const [a, b, c] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

function extractMappedIpv4FromIpv6(ip: string): [number, number, number, number] | null {
  const lower = ip.toLowerCase();
  if (!lower.startsWith("::ffff:")) {
    return null;
  }
  const rest = lower.slice("::ffff:".length);
  const dotted = parseIpv4Octets(rest);
  if (dotted) {
    return dotted;
  }
  const hexGroups = rest.split(":");
  if (hexGroups.length !== 2) {
    return null;
  }
  const hi = Number.parseInt(hexGroups[0], 16);
  const lo = Number.parseInt(hexGroups[1], 16);
  if (Number.isNaN(hi) || Number.isNaN(lo) || hi < 0 || hi > 0xffff || lo < 0 || lo > 0xffff) {
    return null;
  }
  return [(hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff];
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  const family = isIP(ip);

  if (family === 4) {
    const octets = parseIpv4Octets(ip);
    return octets ? isPrivateIpv4(octets) : true;
  }

  if (family === 6) {
    if (ip === "::" || ip === "::1") {
      return true;
    }
    const mapped = extractMappedIpv4FromIpv6(ip);
    if (mapped) {
      return isPrivateIpv4(mapped);
    }
    const firstHex = Number.parseInt(ip.split(":")[0] || "0", 16);
    // fc00::/7 (unique local) and fe80::/10 (link-local) and ff00::/8 (multicast).
    if ((firstHex & 0xfe00) === 0xfc00) return true;
    if ((firstHex & 0xffc0) === 0xfe80) return true;
    if ((firstHex & 0xff00) === 0xff00) return true;
    return false;
  }

  return false;
}

export function isBlockedHostname(rawHost: string): boolean {
  const host = rawHost.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host) {
    return true;
  }
  if (BLOCKED_HOSTNAMES.has(host)) {
    return true;
  }
  if (BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return true;
  }
  return isPrivateOrReservedIp(host);
}

export type ValidatedFetchUrl =
  | { ok: true; url: URL }
  | { ok: false; reason: "INVALID_URL" | "SSRF_BLOCKED" };

export function validateFetchTargetUrl(rawUrl: string): ValidatedFetchUrl {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "INVALID_URL" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "INVALID_URL" };
  }

  if (isBlockedHostname(parsed.hostname)) {
    return { ok: false, reason: "SSRF_BLOCKED" };
  }

  return { ok: true, url: parsed };
}
