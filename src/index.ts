import { Payload, RequestContext, TrackProperties, TrackspireAPI, TrackspireConfig } from "./types";
import { validateAndProcessConfig } from "./config";
import { sendIdentifyRequest, sendTrackRequest } from "./tracker";
import { getLogger } from "./utils";

export class Trackspire implements TrackspireAPI {
  private readonly config: Required<TrackspireConfig>;
  private readonly logger: ReturnType<typeof getLogger>;

  /**
   * @param config - Configuration options.
   * @throws Error if the configuration is invalid.
   */
  constructor(config: TrackspireConfig) {
    this.config = validateAndProcessConfig(config);
    this.logger = getLogger(this.config.debug);
    this.logger.log("Trackspire Node.js SDK Initialized.");
    this.logger.log("Config:", this.config);
  }

  /**
   * Tracks a pageview event.
   *
   * @param payload - Page data. `hostname` is required.
   * @param context - Optional. Original visitor's id, user agent, IP and language, forwarded so the event
   *   attributes to them and not this server.
   */
  public async pageview(payload: Payload, context?: RequestContext): Promise<void> {
    try {
      await sendTrackRequest("pageview", this.config, this.logger, payload, context);
    } catch (error) {
      this.logger.error("Tracking request failed at the pageview method level.", error);
    }
  }

  /**
   * Tracks a custom event.
   *
   * @param eventName - The name of the event.
   * @param payload - Page data. `hostname` is required.
   * @param properties - Optional. Additional structured data about the event.
   * @param context - Optional. Original visitor's user agent / IP / language.
   */
  public async event(
    eventName: string,
    payload: Payload,
    properties?: TrackProperties,
    context?: RequestContext,
  ): Promise<void> {
    try {
      await sendTrackRequest("custom_event", this.config, this.logger, payload, context, { eventName, properties });
    } catch (error) {
      this.logger.error("Tracking request failed at the event method level.", error);
    }
  }

  /**
   * Aliases a tracking user to a known user ID.
   *
   * @param userId - The user ID to identify the visitor as.
   * @param isNewIdentified - Whether this is the first time the user is being identified.
   * @param context - Optional. Original visitor's user agent / IP / language.
   */
  public async identify(userId: string, isNewIdentified: boolean, context?: RequestContext): Promise<void> {
    try {
      await sendIdentifyRequest(this.config, this.logger, userId, isNewIdentified, context);
    } catch (error) {
      this.logger.error("Identify request failed at the identify method level.", error);
    }
  }
}

export { toPagePayload, toRequestContext } from "./context";
export type {
  TrackspireConfig,
  Payload,
  RequestContext,
  HeaderSource,
  TrackProperties,
  PropertyValue,
  EventType,
} from "./types";
