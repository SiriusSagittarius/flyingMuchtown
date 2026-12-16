import type { IncomingMessage } from 'http';

// Echte Adresse des Spielers für Sperren gegen zu schnelle Anfragen und den Besucherzähler.
// Der Server lauscht nur auf 127.0.0.1, davor steht nginx (setzt X-Real-IP) oder der Cloudflare-Tunnel
// (setzt CF-Connecting-IP). Welche Kopfzeile gilt, steht in IP_HEADER (Standard x-real-ip), damit niemand
// über eine selbst mitgeschickte Kopfzeile eine fremde Adresse vortäuschen kann.
const HEADER = (process.env.IP_HEADER || 'x-real-ip').toLowerCase();

export function clientIp(req: IncomingMessage | undefined, fallback = '?'): string {
  if (!req) return fallback;
  const h = req.headers[HEADER];
  return String((Array.isArray(h) ? h[0] : h) || req.socket?.remoteAddress || fallback);
}
