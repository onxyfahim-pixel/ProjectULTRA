/**
 * Validates that a webhook URL is a public http(s) endpoint and blocks loopback,
 * link-local, RFC1918 private LAN ranges, CGNAT, IPv6 private/link-local, and internal hostnames.
 */
export function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

    if (
      !host ||
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '::' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      return false;
    }

    // Block IPv4 loopback, RFC1918 private ranges, CGNAT (100.64/10), and link-local (169.254/16)
    const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
    if (ipv4) {
      const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
      if (a === 10) return false;
      if (a === 127) return false;
      if (a === 0) return false;
      if (a === 169 && b === 254) return false;
      if (a === 192 && b === 168) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 100 && b >= 64 && b <= 127) return false;
    }

    // Block IPv6 unique-local (fc00::/7) & link-local (fe80::/10) & IPv4-mapped private addrs
    if (host.includes(':')) {
      if (
        /^(fc|fd|fe[89ab]|::ffff:(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.))/i.test(
          host
        )
      ) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}
