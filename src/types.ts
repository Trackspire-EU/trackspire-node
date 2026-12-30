export interface TrackspireConfig {
  /** Base URL of the Trackspire API, e.g. "https://track.example.com" */
  apiHost: string;
  siteId: string;
  debug?: boolean;
  /** Abort a request after this many milliseconds. Default: 3000 */
  timeoutMs?: number;
}

export type EventType = "pageview" | "custom_event";

export type PropertyValue = string | number | boolean;

export interface TrackProperties {
  [key: string]: PropertyValue | PropertyValue[];
}

export interface Payload {
  hostname: string;
  pathname?: string;
  querystring?: string;
  pageTitle?: string;
  referrer?: string;
  userId?: string;
  language?: string;
}

/** Original visitor context, forwarded so server-side events attribute to the real visitor, not this SDK's host. */
export interface RequestContext {
  /**
   * Optional stable id of your own, e.g. from your server session. Without it, the API derives the visitor from IP
   * address and user agent, which also links server-side events to the visitor's browser events.
   * Allowed: 1-100 characters of `a-z`, `A-Z`, `0-9`, `_` and `-`.
   */
  visitorId?: string;
  userAgent?: string;
  ipAddress?: string;
  acceptLanguage?: string;
}

/** Request headers as provided by the Fetch API (`Request.headers`, Next.js `headers()`) or Node's `http` module. */
export type HeaderSource = Headers | Record<string, string | string[] | undefined>;

export interface TrackBody {
  type: EventType;
  siteId: string;
  hostname: string;
  pathname?: string;
  querystring?: string;
  pageTitle?: string;
  referrer?: string;
  userId?: string;
  visitorId?: string;
  language?: string;
  eventName?: string;
  properties?: string;
}

export interface IdentifyBody {
  siteId: string;
  userId: string;
  visitorId?: string;
  isNewIdentified: boolean;
}

export interface TrackspireAPI {
  pageview: (payload: Payload, context?: RequestContext) => Promise<void>;
  event: (
    eventName: string,
    payload: Payload,
    properties?: TrackProperties,
    context?: RequestContext,
  ) => Promise<void>;
  identify: (userId: string, isNewIdentified: boolean, context?: RequestContext) => Promise<void>;
}
