import {
  EventType,
  IdentifyBody,
  Payload,
  RequestContext,
  TrackBody,
  TrackProperties,
  TrackspireConfig,
} from "./types";
import { getLogger } from "./utils";

type Logger = ReturnType<typeof getLogger>;
type ResolvedConfig = Required<TrackspireConfig>;

/** Same rule as the API's `VisitorId`; other values are ignored by the server. */
const VISITOR_ID_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;

/**
 * Sent when the visitor's `Accept-Language` is unknown. The API counts a missing header as a strong bot signal,
 * which would drop server-side events that forward a browser user agent.
 */
const FALLBACK_ACCEPT_LANGUAGE = "*";

function buildHeaders(context: RequestContext): Headers {
  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "application/json",
    "Accept-Language": context.acceptLanguage || FALLBACK_ACCEPT_LANGUAGE,
  });

  if (context.userAgent) headers.set("User-Agent", context.userAgent);
  if (context.ipAddress) headers.set("X-Forwarded-For", context.ipAddress);

  return headers;
}

function resolveVisitorId(context: RequestContext, logger: Logger): string | undefined {
  if (!context.visitorId) return undefined;
  if (VISITOR_ID_PATTERN.test(context.visitorId)) return context.visitorId;

  logger.error("Ignoring invalid `visitorId`, expected 1-100 characters of a-z, A-Z, 0-9, _ and -.");

  return undefined;
}

async function post(
  url: string,
  body: unknown,
  context: RequestContext,
  config: ResolvedConfig,
  logger: Logger,
): Promise<void> {
  logger.log("Sending request to:", url);
  logger.log("Body:", body);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: buildHeaders(context),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.timeoutMs),
    });

    if (!response.ok) {
      logger.error(`Error: ${response.status} ${response.statusText}`, await response.text().catch(() => ""));
      return;
    }

    logger.log(await response.text());
  } catch (error) {
    logger.error("Request failed:", error);
  }
}

export async function sendTrackRequest(
  eventType: EventType,
  config: ResolvedConfig,
  logger: Logger,
  payload: Payload,
  context: RequestContext = {},
  eventData: { eventName?: string; properties?: TrackProperties } = {},
): Promise<void> {
  if (!payload.hostname || payload.hostname.trim() === "") {
    throw new Error("`hostname` is required in the event payload.");
  }

  const { eventName, properties } = eventData;

  if (eventType === "custom_event" && !eventName) {
    throw new Error("`eventName` is required for custom events.");
  }

  const visitorId = resolveVisitorId(context, logger);
  const body: TrackBody = {
    type: eventType,
    siteId: config.siteId,
    ...payload,
    ...(visitorId && { visitorId }),
    ...(eventType === "custom_event" && { eventName }),
    ...(properties && Object.keys(properties).length > 0 && { properties: JSON.stringify(properties) }),
  };

  await post(`${config.apiHost}/track`, body, context, config, logger);
}

export async function sendIdentifyRequest(
  config: ResolvedConfig,
  logger: Logger,
  userId: string,
  isNewIdentified: boolean,
  context: RequestContext = {},
): Promise<void> {
  if (!userId || userId.trim() === "") {
    throw new Error("`userId` is required to identify a user.");
  }

  const visitorId = resolveVisitorId(context, logger);
  const body: IdentifyBody = {
    siteId: config.siteId,
    userId,
    ...(visitorId && { visitorId }),
    isNewIdentified,
  };

  await post(`${config.apiHost}/identify`, body, context, config, logger);
}
