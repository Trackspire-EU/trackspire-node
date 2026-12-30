import { TrackspireConfig } from "./types";

/** Default request timeout in milliseconds, matches the browser SDK's config timeout */
export const DEFAULT_TIMEOUT_MS = 3000;

export function validateAndProcessConfig(options: TrackspireConfig): Required<TrackspireConfig> {
  if (typeof options !== "object" || options === null) {
    throw new Error("Invalid configuration. Expected an object.");
  }

  if (!options.apiHost || options.apiHost.trim() === "") {
    throw new Error("`apiHost` is required in Trackspire config and must be a non-empty string.");
  }
  const finalApiHost = options.apiHost.trim().replace(/\/+$/, "");

  if (!options.siteId || String(options.siteId).trim() === "") {
    throw new Error("`siteId` is required in Trackspire config and must be a non-empty string.");
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error("`timeoutMs` must be a positive number.");
  }

  return {
    apiHost: finalApiHost,
    siteId: String(options.siteId).trim(),
    debug: options.debug ?? false,
    timeoutMs,
  };
}
