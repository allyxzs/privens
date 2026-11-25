import { describe, expect, it } from "vitest";
import { calculatePrivacyScore } from "../src/core/scoring";
import { identifyTracker } from "../src/core/trackers";

describe("Privens privacy scoring", () => {
  it("gives score 100 and grade A when no trackers, third-party cookies, requests or permissions exist", () => {
    const result = calculatePrivacyScore({
      trackers: [],
      cookies: [
        {
          name: "sid",
          domain: "exemplo.com",
          isThirdParty: false,
          isPersistent: false,
          secure: true,
          httpOnly: true,
          sameSite: "strict",
        },
      ],
      externalRequests: [],
      permissions: [],
    });

    expect(result.score).toBe(100);
    expect(result.grade).toBe("A");
    expect(result.level).toBe("good");
  });

  it("applies transparent penalties for trackers, third-party cookies, external requests and permissions", () => {
    const result = calculatePrivacyScore({
      trackers: [
        { domain: "doubleclick.net", name: "DoubleClick Ads", owner: "Google", category: "advertising", risk: "high", count: 5 },
        { domain: "google-analytics.com", name: "Google Analytics", owner: "Google", category: "analytics", risk: "medium", count: 2 },
      ],
      cookies: [
        { name: "IDE", domain: ".doubleclick.net", isThirdParty: true, isPersistent: true, secure: true, httpOnly: true, sameSite: "none" },
      ],
      externalRequests: [
        { domain: "doubleclick.net", type: "script", count: 5, isTracker: true },
        { domain: "google-analytics.com", type: "xhr", count: 2, isTracker: true },
      ],
      permissions: [
        { name: "geolocation", label: "Localização", state: "prompt", requestedBySite: true, sensitivity: "high" },
      ],
    });

    // trackers: 10 + 6 = 16; cookies: 5; requests: floor(2 * 2.5) = 5; permissions: 7 -> total 33 -> score 67 (C)
    expect(result.score).toBe(67);
    expect(result.grade).toBe("C");
    expect(result.criteria.find((c) => c.id === "trackers")?.penalty).toBe(16);
    expect(result.criteria.find((c) => c.id === "cookies")?.penalty).toBe(5);
    expect(result.criteria.find((c) => c.id === "requests")?.penalty).toBe(5);
    expect(result.criteria.find((c) => c.id === "permissions")?.penalty).toBe(7);
  });

  it("identifies known trackers by exact domain and subdomain", () => {
    expect(identifyTracker("stats.doubleclick.net")?.name).toBe("DoubleClick Ads");
    expect(identifyTracker("connect.facebook.net")?.name).toBe("Meta Pixel");
    expect(identifyTracker("cdn.exemplo-limpo.org")).toBeNull();
  });
});