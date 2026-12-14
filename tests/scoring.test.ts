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
describe("Privens scoring caps and catalog (1.1.0)", () => {
  const empty = { trackers: [], cookies: [], externalRequests: [], permissions: [] };

  it("caps every criterion and never goes below zero", () => {
    const tracker = (i: number) => ({
      domain: `tracker-${i}.com`,
      name: `Tracker ${i}`,
      owner: "X",
      category: "advertising" as const,
      risk: "high" as const,
      count: 1,
    });
    const result = calculatePrivacyScore({
      trackers: Array.from({ length: 10 }, (_, i) => tracker(i)),
      cookies: Array.from({ length: 10 }, (_, i) => ({
        name: `c${i}`,
        domain: ".terceiros.com",
        isThirdParty: true,
        isPersistent: true,
        secure: false,
        httpOnly: false,
        sameSite: "none" as const,
      })),
      externalRequests: Array.from({ length: 20 }, (_, i) => ({
        domain: `externo-${i}.com`,
        type: "script" as const,
        count: 1,
        isTracker: false,
      })),
      permissions: Array.from({ length: 6 }, () => ({
        name: "geolocation" as const,
        label: "Localização",
        state: "granted" as const,
        requestedBySite: true,
        sensitivity: "high" as const,
      })),
    });
    expect(result.criteria.map((c) => c.penalty)).toEqual([40, 25, 20, 15]);
    expect(result.score).toBe(0);
    expect(result.grade).toBe("F");
    expect(result.level).toBe("bad");
  });

  it("does not double-penalize the same tracker domain", () => {
    const dup = {
      domain: "doubleclick.net",
      name: "DoubleClick Ads",
      owner: "Google",
      category: "advertising" as const,
      risk: "high" as const,
      count: 3,
    };
    const result = calculatePrivacyScore({ ...empty, trackers: [dup, { ...dup, count: 9 }] });
    expect(result.criteria.find((c) => c.id === "trackers")?.penalty).toBe(10);
    expect(result.criteria.find((c) => c.id === "trackers")?.summary).toContain(
      "1 rastreador identificado",
    );
  });

  it("grades follow the published boundaries", () => {
    const withRequests = (n: number) =>
      calculatePrivacyScore({
        ...empty,
        externalRequests: Array.from({ length: n }, (_, i) => ({
          domain: `e-${i}.com`,
          type: "other" as const,
          count: 1,
          isTracker: false,
        })),
      });
    expect(withRequests(6).score).toBe(85); // floor(6 * 2.5) = 15
    expect(withRequests(6).grade).toBe("A");
    expect(withRequests(8).score).toBe(80);
    expect(withRequests(8).grade).toBe("B");
  });

  it("identifies new catalog entries and prefers specific patterns", () => {
    expect(identifyTracker("ct.pinterest.com")?.name).toBe("Pinterest Conversion");
    expect(identifyTracker("www.pinterest.com")?.name).toBe("Pinterest Tag");
    expect(identifyTracker("ib.adnxs.com")?.name).toBe("Xandr (AppNexus)");
    expect(identifyTracker("WWW.HOTJAR.COM.")?.name).toBe("Hotjar Replay");
    expect(identifyTracker("")).toBeNull();
    // Domínio parecido não é rastreador: sufixo precisa ser de verdade.
    expect(identifyTracker("notdoubleclick.net.evil.com")).toBeNull();
    expect(identifyTracker("fakedoubleclick.net")).toBeNull();
  });
});
