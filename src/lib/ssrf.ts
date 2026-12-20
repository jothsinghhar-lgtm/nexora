import dns from "node:dns/promises";
import net from "node:net";

function isPrivateIPv4(ip: string): boolean {
  const octets = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::1" || normalized === "::") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA
  if (normalized.startsWith("fe80")) return true; // link-local
  if (normalized.startsWith("::ffff:")) {
    return isPrivateIPv4(normalized.slice("::ffff:".length));
  }
  return false;
}

export function isPrivateIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIPv4(ip);
  if (version === 6) return isPrivateIPv6(ip);
  return true;
}

function getAllowedLocalHosts(): Set<string> {
  const raw = process.env.ALLOWED_LOCAL_FETCH_HOSTS || "";
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

/**
 * Validates that a user-supplied or agent-supplied URL uses http/https and does not
 * resolve to loopback, link-local, metadata, or RFC1918 private network addresses.
 */
export async function assertSafeFetchUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS URLs are permitted.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("Embedded credentials in URLs are not permitted.");
  }

  const host = parsed.hostname.toLowerCase();
  const allowedLocalHosts = getAllowedLocalHosts();
  if (allowedLocalHosts.has(host)) {
    return parsed;
  }

  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Fetching localhost or internal hostnames is blocked.");
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error("Fetching private or loopback IP addresses is blocked.");
    }
    return parsed;
  }

  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    throw new Error(`Could not resolve hostname: ${host}`);
  }

  if (records.length === 0) {
    throw new Error(`Hostname resolved to no addresses: ${host}`);
  }

  for (const record of records) {
    if (isPrivateIp(record.address)) {
      throw new Error("Target URL resolves to a restricted private network address.");
    }
  }

  return parsed;
}

/**
 * Validates an admin-configured service base URL (Ollama / SearXNG).
 * Allows localhost/LAN/Docker hostnames because self-hosted services run locally.
 */
export function validateServiceBaseUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Service URL must start with http:// or https://");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Service URL cannot contain embedded credentials.");
  }
  return parsed.toString().replace(/\/+$/, "");
}
