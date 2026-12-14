import type { TrackerCategory } from "../types/privacy";
import { normalizeHostname } from "./domain";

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
  { pattern: "googleadservices.com", name: "Google Ads Conversion", owner: "Google", category: "advertising", risk: "high" },
  { pattern: "googletagservices.com", name: "Google Tag Services", owner: "Google", category: "advertising", risk: "medium" },
  { pattern: "amazon-adsystem.com", name: "Amazon Ads", owner: "Amazon", category: "advertising", risk: "high" },
  { pattern: "adsrvr.org", name: "The Trade Desk", owner: "The Trade Desk", category: "advertising", risk: "high" },
  { pattern: "adnxs.com", name: "Xandr (AppNexus)", owner: "Microsoft", category: "advertising", risk: "high" },
  { pattern: "rubiconproject.com", name: "Magnite / Rubicon", owner: "Magnite", category: "advertising", risk: "high" },
  { pattern: "pubmatic.com", name: "PubMatic", owner: "PubMatic", category: "advertising", risk: "high" },
  { pattern: "openx.net", name: "OpenX", owner: "OpenX", category: "advertising", risk: "high" },
  { pattern: "casalemedia.com", name: "Index Exchange", owner: "Index Exchange", category: "advertising", risk: "high" },
  { pattern: "bidswitch.net", name: "BidSwitch", owner: "Criteo", category: "advertising", risk: "high" },
  { pattern: "smartadserver.com", name: "Equativ / Smart AdServer", owner: "Equativ", category: "advertising", risk: "medium" },
  { pattern: "scorecardresearch.com", name: "Comscore Scorecard", owner: "Comscore", category: "analytics", risk: "medium" },
  { pattern: "quantserve.com", name: "Quantcast Measure", owner: "Quantcast", category: "analytics", risk: "medium" },
  { pattern: "chartbeat.com", name: "Chartbeat", owner: "Chartbeat", category: "analytics", risk: "low" },
  { pattern: "parsely.com", name: "Parse.ly", owner: "Automattic", category: "analytics", risk: "low" },
  { pattern: "amplitude.com", name: "Amplitude", owner: "Amplitude", category: "analytics", risk: "medium" },
  { pattern: "fullstory.com", name: "FullStory Replay", owner: "FullStory", category: "session-replay", risk: "high" },
  { pattern: "mouseflow.com", name: "Mouseflow Replay", owner: "Mouseflow", category: "session-replay", risk: "high" },
  { pattern: "logrocket.com", name: "LogRocket Replay", owner: "LogRocket", category: "session-replay", risk: "high" },
  { pattern: "pinterest.com", name: "Pinterest Tag", owner: "Pinterest", category: "social", risk: "medium" },
  { pattern: "ct.pinterest.com", name: "Pinterest Conversion", owner: "Pinterest", category: "social", risk: "medium" },
  { pattern: "snapchat.com", name: "Snap Pixel", owner: "Snap", category: "social", risk: "high" },
  { pattern: "bat.bing.com", name: "Microsoft UET Tag", owner: "Microsoft", category: "advertising", risk: "medium" },
  { pattern: "yandex.ru", name: "Yandex Metrica", owner: "Yandex", category: "analytics", risk: "medium" },
];

export const TRACKER_CATEGORY_LABELS: Record<TrackerCategory, string> = {
  analytics: "Análise de uso",
  advertising: "Publicidade",
  social: "Redes sociais",
  fingerprinting: "Fingerprinting",
  "session-replay": "Gravação de sessão",
};

// Padrões mais específicos primeiro: `connect.facebook.net` precisa vencer
// um eventual padrão genérico do mesmo dono, e `ct.pinterest.com` vencer
// `pinterest.com`, independentemente da ordem do catálogo.
const TRACKERS_BY_SPECIFICITY = [...KNOWN_TRACKERS].sort(
  (a, b) => b.pattern.length - a.pattern.length,
);

export function identifyTracker(hostname: string): KnownTrackerEntry | null {
  const normalized = normalizeHostname(hostname);
  if (!normalized) return null;
  for (const entry of TRACKERS_BY_SPECIFICITY) {
    if (normalized === entry.pattern || normalized.endsWith(`.${entry.pattern}`)) {
      return entry;
    }
  }
  return null;
}