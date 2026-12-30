import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Trackspire } from "../src/index";

const API_HOST = "https://track.example.com";
const CHROME_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) "
  + "Chrome/131.0.0.0 Safari/537.36";

type FetchMock = ReturnType<typeof vi.fn<typeof fetch>>;

function lastRequest(fetchMock: FetchMock): { url: string; headers: Headers; body: Record<string, unknown> } {
  const [url, init] = fetchMock.mock.calls.at(-1)!;

  return {
    url: String(url),
    headers: init!.headers as Headers,
    body: JSON.parse(String(init!.body)),
  };
}

describe("Trackspire", () => {
  let fetchMock: FetchMock;

  beforeEach(() => {
    fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("OK"));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("configuration", () => {
    it.each([
      ["missing apiHost", { apiHost: "", siteId: "1" }],
      ["blank apiHost", { apiHost: "   ", siteId: "1" }],
      ["missing siteId", { apiHost: API_HOST, siteId: "" }],
      ["zero timeout", { apiHost: API_HOST, siteId: "1", timeoutMs: 0 }],
      ["negative timeout", { apiHost: API_HOST, siteId: "1", timeoutMs: -1 }],
      ["NaN timeout", { apiHost: API_HOST, siteId: "1", timeoutMs: Number.NaN }],
    ])("shouldRejectConfigWith %s", (_, config) => {
      expect(() => new Trackspire(config)).toThrow();
    });

    it("shouldStripTrailingSlashesFromApiHost", async () => {
      const trackspire = new Trackspire({ apiHost: `${API_HOST}//`, siteId: "1" });

      await trackspire.pageview({ hostname: "example.com" });

      expect(lastRequest(fetchMock).url).toBe(`${API_HOST}/track`);
    });
  });

  describe("pageview", () => {
    it("shouldSendPageviewWithSiteIdAndPayload", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "42" });

      await trackspire.pageview({ hostname: "example.com", pathname: "/checkout", querystring: "?step=2" });

      expect(lastRequest(fetchMock).body).toEqual({
        type: "pageview",
        siteId: "42",
        hostname: "example.com",
        pathname: "/checkout",
        querystring: "?step=2",
      });
    });

    it("shouldNotSendPageviewWithoutHostname", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.pageview({ hostname: " " });

      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("event", () => {
    it("shouldSerializePropertiesAsJsonString", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.event("purchase", { hostname: "example.com" }, { amount: 49.99, currency: "EUR" });

      expect(lastRequest(fetchMock).body).toMatchObject({
        type: "custom_event",
        eventName: "purchase",
        properties: JSON.stringify({ amount: 49.99, currency: "EUR" }),
      });
    });

    it("shouldOmitEmptyProperties", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.event("signup", { hostname: "example.com" }, {});

      expect(lastRequest(fetchMock).body).not.toHaveProperty("properties");
    });

    it("shouldNotSendEventWithoutName", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.event("", { hostname: "example.com" });

      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("visitor context", () => {
    it("shouldSendValidVisitorIdInBody", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.pageview({ hostname: "example.com" }, { visitorId: "v_1a2B-3c" });

      expect(lastRequest(fetchMock).body.visitorId).toBe("v_1a2B-3c");
    });

    it.each([
      ["with spaces", "visitor 1"],
      ["with non-ASCII characters", "besucher-ä"],
      ["longer than 100 characters", "a".repeat(101)],
    ])("shouldDropVisitorId %s", async (_, visitorId) => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.pageview({ hostname: "example.com" }, { visitorId });

      expect(lastRequest(fetchMock).body).not.toHaveProperty("visitorId");
    });

    it("shouldAcceptVisitorIdOfExactly100Characters", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });
      const visitorId = "a".repeat(100);

      await trackspire.pageview({ hostname: "example.com" }, { visitorId });

      expect(lastRequest(fetchMock).body.visitorId).toBe(visitorId);
    });

    it("shouldForwardVisitorHeaders", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.pageview(
        { hostname: "example.com" },
        { userAgent: CHROME_USER_AGENT, ipAddress: "203.0.113.7", acceptLanguage: "de-DE,de;q=0.9" },
      );

      const { headers } = lastRequest(fetchMock);
      expect(headers.get("User-Agent")).toBe(CHROME_USER_AGENT);
      expect(headers.get("X-Forwarded-For")).toBe("203.0.113.7");
      expect(headers.get("Accept-Language")).toBe("de-DE,de;q=0.9");
    });

    it("shouldSendFallbackAcceptLanguageSoForwardedBrowserUserAgentIsNotFlaggedAsBot", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.pageview({ hostname: "example.com" }, { userAgent: CHROME_USER_AGENT });

      expect(lastRequest(fetchMock).headers.get("Accept-Language")).toBe("*");
      expect(lastRequest(fetchMock).headers.get("Accept")).toBe("application/json");
    });
  });

  describe("identify", () => {
    it("shouldSendIdentifyWithVisitorId", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.identify("user_123", true, { visitorId: "v_abc" });

      const { url, body } = lastRequest(fetchMock);
      expect(url).toBe(`${API_HOST}/identify`);
      expect(body).toEqual({ siteId: "1", userId: "user_123", visitorId: "v_abc", isNewIdentified: true });
    });

    it("shouldNotSendIdentifyWithoutUserId", async () => {
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await trackspire.identify("", false);

      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("failure handling", () => {
    it("shouldResolveWhenNetworkFails", async () => {
      fetchMock.mockRejectedValue(new TypeError("fetch failed"));
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await expect(trackspire.pageview({ hostname: "example.com" })).resolves.toBeUndefined();
    });

    it("shouldResolveWhenApiRespondsWithError", async () => {
      fetchMock.mockResolvedValue(new Response("Too Many Requests", { status: 429 }));
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1" });

      await expect(trackspire.pageview({ hostname: "example.com" })).resolves.toBeUndefined();
    });

    it("shouldAbortRequestAfterTimeout", async () => {
      fetchMock.mockImplementation(
        (_, init) =>
          new Promise((_resolve, reject) => {
            init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason));
          }),
      );
      const trackspire = new Trackspire({ apiHost: API_HOST, siteId: "1", timeoutMs: 20 });

      await expect(trackspire.pageview({ hostname: "example.com" })).resolves.toBeUndefined();
      expect(lastRequest(fetchMock).url).toBe(`${API_HOST}/track`);
    });
  });
});
