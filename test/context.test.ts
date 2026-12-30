import { describe, expect, it } from "vitest";
import { toPagePayload, toRequestContext } from "../src/index";

describe("toRequestContext", () => {
  it("shouldReadFetchApiHeaders", () => {
    const headers = new Headers({
      "user-agent": "Mozilla/5.0",
      "accept-language": "de-DE",
      "x-forwarded-for": "203.0.113.7, 10.0.0.1",
    });

    expect(toRequestContext(headers, "v_abc")).toEqual({
      visitorId: "v_abc",
      userAgent: "Mozilla/5.0",
      ipAddress: "203.0.113.7",
      acceptLanguage: "de-DE",
    });
  });

  it("shouldReadNodeIncomingHttpHeaders", () => {
    const headers = {
      "user-agent": "Mozilla/5.0",
      "accept-language": "en-US",
      "x-forwarded-for": ["198.51.100.4", "10.0.0.1"],
    };

    expect(toRequestContext(headers)).toEqual({
      visitorId: undefined,
      userAgent: "Mozilla/5.0",
      ipAddress: "198.51.100.4",
      acceptLanguage: "en-US",
    });
  });

  it.each([
    ["cf-connecting-ip", { "cf-connecting-ip": "203.0.113.1", "x-real-ip": "203.0.113.2" }, "203.0.113.1"],
    ["x-real-ip", { "x-real-ip": "203.0.113.2", "x-forwarded-for": "203.0.113.3" }, "203.0.113.2"],
    ["x-forwarded-for", { "x-forwarded-for": " 2001:db8::1 , 10.0.0.1" }, "2001:db8::1"],
  ])("shouldPreferClientIpFrom %s", (_, headers, expectedIp) => {
    expect(toRequestContext(new Headers(headers)).ipAddress).toBe(expectedIp);
  });

  it("shouldReturnEmptyContextWithoutHeaders", () => {
    expect(toRequestContext(new Headers(), "")).toEqual({
      visitorId: undefined,
      userAgent: undefined,
      ipAddress: undefined,
      acceptLanguage: undefined,
    });
  });
});

describe("toPagePayload", () => {
  it("shouldSplitUrlIntoPayload", () => {
    expect(toPagePayload("https://shop.example.com/checkout?step=2#summary")).toEqual({
      hostname: "shop.example.com",
      pathname: "/checkout",
      querystring: "?step=2",
    });
  });

  it("shouldOmitEmptyQuerystringAndMergeExtraFields", () => {
    expect(toPagePayload(new URL("https://example.com/"), { pageTitle: "Startseite", userId: "user_123" })).toEqual({
      hostname: "example.com",
      pathname: "/",
      querystring: undefined,
      pageTitle: "Startseite",
      userId: "user_123",
    });
  });

  it("shouldKeepNonAsciiPathEncoded", () => {
    expect(toPagePayload("https://example.com/über-uns").pathname).toBe("/%C3%BCber-uns");
  });

  it("shouldThrowOnRelativeUrl", () => {
    expect(() => toPagePayload("/checkout")).toThrow(TypeError);
  });
});
