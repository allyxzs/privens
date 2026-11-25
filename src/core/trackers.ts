import type { TrackerCategory } from "../types/privacy";

export interface KnownTrackerEntry {
  pattern: string;
  name: string;
  owner: string;
  category: TrackerCategory;
  risk: "low" | "medium" | "high";
}

export const KNOWN_TRACKERS: KnownTrackerEntry[] = [
  { pattern: "google-analytics.com", name: "Google Analytics", owner: "Google", category: "analytics", risk: "medium" },
  { pattern: "googletagmanager.com", name: "Google Tag Manager", owner: "Google", category: "analytics", risk: "medium" },
  { pattern: "doubleclick.net", name: "DoubleClick Ads", owner: "Google", category: "advertising", risk: "high" },
  { pattern: "googlesyndication.com", name: "Google AdSense", owner: "Google", category: "advertising", risk: "high" },
  { pattern: "connect.facebook.net", name: "Meta Pixel", owner: "Meta", category: "social", risk: "high" },
  { pattern: "facebook.com", name: "Meta Tracker", owner: "Meta", category: "social", risk: "high" },
  { pattern: "analytics.tiktok.com", name: "TikTok Pixel", owner: "ByteDance", category: "advertising", risk: "high" },
  { pattern: "hotjar.com", name: "Hotjar Replay", owner: "Contentsquare", category: "session-replay", risk: "high" },
  { pattern: "clarity.ms", name: "Microsoft Clarity", owner: "Microsoft", category: "session-replay", risk: "medium" },
  { pattern: "mixpanel.com", name: "Mixpanel", owner: "Mixpanel", category: "analytics", risk: "medium" },
  { pattern: "segment.io", name: "Segment", owner: "Twilio", category: "analytics", risk: "medium" },
  { pattern: "criteo.com", name: "Criteo Retargeting", owner: "Criteo", category: "advertising", risk: "high" },
  { pattern: "taboola.com", name: "Taboola", owner: "Taboola", category: "advertising", risk: "high" },
  { pattern: "outbrain.com", name: "Outbrain", owner: "Outbrain", category: "advertising", risk: "high" },
  { pattern: "fpjs.io", name: "FingerprintJS", owner: "Fingerprint", category: "fingerprinting", risk: "high" },
  { pattern: "ads-twitter.com", name: "X Ads Pixel", owner: "X Corp", category: "social", risk: "medium" },
  { pattern: "snap.licdn.com", name: "LinkedIn Insight", owner: "Microsoft", category: "social", risk: "medium" },
  { pattern: "sentry.io", name: "Sentry Telemetry", owner: "Sentry", category: "analytics", risk: "low" },
];

export const TRACKER_CATEGORY_LABELS: Record<TrackerCategory, string> = {
  analytics: "Análise de uso",
  advertising: "Publicidade",
  social: "Redes sociais",
  fingerprinting: "Fingerprinting",
  "session-replay": "Gravação de sessão",
};

export function identifyTracker(hostname: string): KnownTrackerEntry | null {
  const normalized = hostname.toLowerCase().replace(/^www\./, "");
  for (const entry of KNOWN_TRACKERS) {
    if (normalized === entry.pattern || normalized.endsWith(`.${entry.pattern}`)) {
      return entry;
    }
  }
  return null;
}