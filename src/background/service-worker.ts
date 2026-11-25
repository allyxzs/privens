import { calculatePrivacyScore } from "../core/scoring";
import { identifyTracker } from "../core/trackers";
import type {
  CookieAuditItem,
  DomainAuditReport,
  ExternalRequestItem,
  PermissionAuditItem,
  TrackerMatch,
} from "../types/privacy";

const STORAGE_KEY = "privens_domain_reports";

interface TabCollector {
  domain: string;
  requests: Map<string, ExternalRequestItem>;
  trackers: Map<string, TrackerMatch>;
  permissions: PermissionAuditItem[];
}

const tabCollectors = new Map<number, TabCollector>();

function extractHostname(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
}

function getBaseDomain(hostname: string): string {
  const parts = hostname.split(".");
  if (parts.length <= 2) return hostname;
  return parts.slice(-2).join(".");
}

function mapResourceType(type: chrome.webRequest.ResourceType): ExternalRequestItem["type"] {
  if (type === "script" || type === "image" || type === "sub_frame" || type === "stylesheet") {
    return type;
  }
  if (type === "xmlhttprequest") return "xhr";
  return "other";
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "loading" && tab.url) {
    const domain = extractHostname(tab.url);
    if (domain) {
      tabCollectors.set(tabId, {
        domain,
        requests: new Map(),
        trackers: new Map(),
        permissions: [],
      });
    }
  }
  if (changeInfo.status === "complete" && tab.url) {
    void finalizeReport(tabId, tab.url);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabCollectors.delete(tabId);
});

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    const collector = tabCollectors.get(details.tabId);
    if (!collector) return;

    const targetHost = extractHostname(details.url);
    if (!targetHost) return;
    if (getBaseDomain(targetHost) === getBaseDomain(collector.domain)) return;

    const tracker = identifyTracker(targetHost);
    const existingReq = collector.requests.get(targetHost);
    if (existingReq) {
      existingReq.count += 1;
    } else {
      collector.requests.set(targetHost, {
        domain: targetHost,
        type: mapResourceType(details.type),
        count: 1,
        isTracker: Boolean(tracker),
        ...(tracker ? { trackerName: tracker.name } : {}),
      });
    }

    if (tracker) {
      const existingTracker = collector.trackers.get(tracker.pattern);
      if (existingTracker) {
        existingTracker.count += 1;
      } else {
        collector.trackers.set(tracker.pattern, {
          domain: tracker.pattern,
          name: tracker.name,
          owner: tracker.owner,
          category: tracker.category,
          risk: tracker.risk,
          count: 1,
        });
      }
    }
  },
  { urls: ["<all_urls>"] }
);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "PRIVENS_PERMISSIONS" && sender.tab?.id !== undefined) {
    const collector = tabCollectors.get(sender.tab.id);
    if (collector && Array.isArray(message.permissions)) {
      collector.permissions = message.permissions as PermissionAuditItem[];
      if (sender.tab.url) {
        void finalizeReport(sender.tab.id, sender.tab.url);
      }
    }
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === "PRIVENS_GET_REPORTS") {
    chrome.storage.local.get(STORAGE_KEY).then((data) => {
      const reports = (data[STORAGE_KEY] as Record<string, DomainAuditReport> | undefined) ?? {};
      sendResponse({ reports });
    });
    return true;
  }

  return false;
});

async function auditCookies(url: string, pageDomain: string): Promise<CookieAuditItem[]> {
  const rawCookies = await chrome.cookies.getAll({ url });
  const pageBase = getBaseDomain(pageDomain);
  const nowSec = Date.now() / 1000;

  return rawCookies.map((c) => {
    const cookieDomain = c.domain.replace(/^\./, "").toLowerCase();
    const isThirdParty = getBaseDomain(cookieDomain) !== pageBase;
    const isPersistent = !c.session && typeof c.expirationDate === "number";
    const expiresInDays =
      isPersistent && c.expirationDate
        ? Math.max(0, Math.round((c.expirationDate - nowSec) / 86400))
        : undefined;

    const sameSite: CookieAuditItem["sameSite"] =
      c.sameSite === "strict"
        ? "strict"
        : c.sameSite === "lax"
          ? "lax"
          : c.sameSite === "no_restriction"
            ? "none"
            : "unspecified";

    return {
      name: c.name,
      domain: c.domain,
      isThirdParty,
      isPersistent,
      secure: c.secure,
      httpOnly: c.httpOnly,
      sameSite,
      ...(expiresInDays !== undefined ? { expiresInDays } : {}),
    };
  });
}

async function finalizeReport(tabId: number, url: string): Promise<void> {
  const domain = extractHostname(url);
  if (!domain) return;

  const collector = tabCollectors.get(tabId) ?? {
    domain,
    requests: new Map<string, ExternalRequestItem>(),
    trackers: new Map<string, TrackerMatch>(),
    permissions: [],
  };

  const cookies = await auditCookies(url, domain);
  const trackers = Array.from(collector.trackers.values());
  const externalRequests = Array.from(collector.requests.values());
  const permissions = collector.permissions;

  const score = calculatePrivacyScore({
    trackers,
    cookies,
    externalRequests,
    permissions,
  });

  const report: DomainAuditReport = {
    domain,
    auditedAt: new Date().toISOString(),
    trackers,
    cookies,
    externalRequests,
    permissions,
    score,
  };

  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const allReports = (stored[STORAGE_KEY] as Record<string, DomainAuditReport> | undefined) ?? {};
  allReports[domain] = report;
  await chrome.storage.local.set({ [STORAGE_KEY]: allReports });

  const badgeColor =
    score.level === "good" ? "#15803d" : score.level === "warn" ? "#b45309" : "#b91c1c";
  await chrome.action.setBadgeText({ tabId, text: String(score.score) });
  await chrome.action.setBadgeBackgroundColor({ tabId, color: badgeColor });
}
