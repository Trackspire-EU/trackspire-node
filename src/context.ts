import { HeaderSource, Payload, RequestContext } from "./types";

function readHeader(headers: HeaderSource, name: string): string | undefined {
  if (typeof (headers as Headers).get === "function") {
    return (headers as Headers).get(name) ?? undefined;
  }

  const value = (headers as Record<string, string | string[] | undefined>)[name];
  if (Array.isArray(value)) return value.join(", ");

  return value;
}

function readClientIp(headers: HeaderSource): string | undefined {
  const directIp = readHeader(headers, "cf-connecting-ip") ?? readHeader(headers, "x-real-ip");
  if (directIp) return directIp.trim();

  // The leftmost entry is the address the first proxy received the request from.
  const forwardedFor = readHeader(headers, "x-forwarded-for")?.split(",")[0]?.trim();

  return forwardedFor || undefined;
}

/**
 * Builds the visitor context from the headers of the incoming request.
 *
 * Works with `Request.headers` (Next.js route handlers, middleware, Vite SSR frameworks), `await headers()` in
 * Next.js server components and actions, and `IncomingMessage.headers` of Node's `http` module (Express, Fastify).
 *
 * @param headers - Headers of the visitor's request to your server.
 * @param visitorId - Optional. Stable id of your own, see {@link RequestContext.visitorId}.
 */
export function toRequestContext(headers: HeaderSource, visitorId?: string): RequestContext {
  return {
    visitorId: visitorId || undefined,
    userAgent: readHeader(headers, "user-agent") || undefined,
    ipAddress: readClientIp(headers),
    acceptLanguage: readHeader(headers, "accept-language") || undefined,
  };
}

/**
 * Builds the page data from a URL, e.g. `request.url` or `request.nextUrl`.
 *
 * @param url - Absolute URL of the visited page.
 * @param extra - Optional. Further fields such as `pageTitle`, `referrer` or `userId`.
 */
export function toPagePayload(url: string | URL, extra: Omit<Partial<Payload>, "hostname"> = {}): Payload {
  const parsedUrl = typeof url === "string" ? new URL(url) : url;

  return {
    hostname: parsedUrl.hostname,
    pathname: parsedUrl.pathname,
    querystring: parsedUrl.search || undefined,
    ...extra,
  };
}
