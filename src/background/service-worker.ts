import { extractHostname, getBaseDomain, isSameSite } from "../core/domain";
import { pruneReports } from "../core/reports";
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
const SESSION_KEY = "privens_tab_collectors";
/** Teto de domínios externos consultados na auditoria de cookies. */
const MAX_COOKIE_DOMAINS = 25;

interface TabCollector {
  domain: string;
  requests: Map<string, ExternalRequestItem>;
  trackers: Map<string, TrackerMatch>;
  permissions: PermissionAuditItem[];
}

interface SerializedCollector {
  domain: string;
  requests: ExternalRequestItem[];
  trackers: TrackerMatch[];
  permissions: PermissionAuditItem[];
}

/**
 * Coletores por aba. Num service worker MV3 a memória some quando o worker
 * dorme (cerca de 30 s ocioso) — na 1.0.0 isso apagava requisições e
 * rastreadores já coletados e o relatório final saía incompleto. Agora o
 * estado é espelhado em `chrome.storage.session` (sobrevive ao sono do
 * worker, some ao fechar o navegador) e restaurado na inicialização.
 */
const tabCollectors = new Map<number, TabCollector>();
let collectorsRestored: Promise<void> | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function restoreCollectors(): Promise<void> {
  collectorsRestored ??= (async () => {
    try {
      const data = await chrome.storage.session.get(SESSION_KEY);
      const saved = (data[SESSION_KEY] ?? {}) as Record<string, SerializedCollector>;
      for (const [tabId, collector] of Object.entries(saved)) {
        if (tabCollectors.has(Number(tabId))) continue;
        tabCollectors.set(Number(tabId), {
          domain: collector.domain,
          requests: new Map(collector.requests.map((r) => [r.domain, r])),
          trackers: new Map(collector.trackers.map((t) => [t.domain, t])),
          permissions: collector.permissions ?? [],
        });
      }
    } catch {
      // storage.session indisponível: segue só em memória.
    }
  })();
  return collectorsRestored;
}

function persistCollectors(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    const serialized: Record<string, SerializedCollector> = {};
    for (const [tabId, collector] of tabCollectors) {
      serialized[String(tabId)] = {
        domain: collector.domain,
        requests: [...collector.requests.values()],
        trackers: [...collector.trackers.values()],
        permissions: collector.permissions,
      };
    }
    void chrome.storage.session.set({ [SESSION_KEY]: serialized }).catch(() => {});
  }, 400);
}

/**
 * Fila de escrita dos relatórios. Sem ela, duas abas finalizando ao mesmo
 * tempo faziam ler-modificar-gravar concorrente e uma apagava o relatório
 * da outra.
 */
let writeQueue: Promise<unknown> = Promise.resolve();
function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => {});
  return run;
}

async function readReports(): Promise<Record<string, DomainAuditReport>> {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return (data[STORAGE_KEY] as Record<string, DomainAuditReport> | undefined) ?? {};
}

function mapResourceType(type: chrome.webRequest.ResourceType): ExternalRequestItem["type"] {
  if (type === "script" || type === "image" || type === "sub_frame" || type === "stylesheet") {
    return type;
  }
  if (type === "xmlhttprequest") return "xhr";
  return "other";
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "loading") {
    // Nota antiga não pode ficar pendurada na aba durante a navegação.
    void chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {});
    if (tab.url) {
      const domain = extractHostname(tab.url);
      if (domain) {
        tabCollectors.set(tabId, {
          domain,
          requests: new Map(),
          trackers: new Map(),
          permissions: [],
        });
      } else {
        tabCollectors.delete(tabId);
      }
      persistCollectors();
    }
  }
  if (changeInfo.status === "complete" && tab.url) {
    void finalizeReport(tabId, tab.url);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabCollectors.delete(tabId);
  persistCollectors();
});

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    const collector = tabCollectors.get(details.tabId);
    if (!collector) {
      // Worker pode ter acordado agora: restaura para as próximas.
      void restoreCollectors();
      return;
    }

    const targetHost = extractHostname(details.url);
    if (!targetHost) return;
    if (isSameSite(targetHost, collector.domain)) return;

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
    persistCollectors();
  },
  { urls: ["<all_urls>"] },
);

const PERMISSION_NAMES = new Set([
  "geolocation",
  "camera",
  "microphone",
  "notifications",
  "clipboard-read",
  "persistent-storage",
]);

/** Valida o que o content script manda — página nenhuma injeta relatório. */
function sanitizePermissions(value: unknown): PermissionAuditItem[] {
  if (!Array.isArray(value)) return [];
  const clean: PermissionAuditItem[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const p = item as Record<string, unknown>;
    if (typeof p.name !== "string" || !PERMISSION_NAMES.has(p.name)) continue;
    if (p.state !== "granted" && p.state !== "prompt" && p.state !== "denied") continue;
    if (p.sensitivity !== "low" && p.sensitivity !== "medium" && p.sensitivity !== "high") continue;
    clean.push({
      name: p.name as PermissionAuditItem["name"],
      label: typeof p.label === "string" ? p.label.slice(0, 60) : p.name,
      state: p.state,
      requestedBySite: p.state !== "prompt",
      sensitivity: p.sensitivity,
    });
  }
  return clean;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "PRIVENS_PERMISSIONS" && sender.tab?.id !== undefined) {
    const tabId = sender.tab.id;
    const tabUrl = sender.tab.url;
    void (async () => {
      await restoreCollectors();
      const collector = tabCollectors.get(tabId);
      // Só aceita se a aba ainda está no domínio coletado (sem corrida
      // com uma navegação que já trocou de site).
      if (collector && tabUrl && extractHostname(tabUrl) === collector.domain) {
        collector.permissions = sanitizePermissions(message.permissions);
        persistCollectors();
        await finalizeReport(tabId, tabUrl);
      }
    })();
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === "PRIVENS_GET_REPORTS") {
    readReports()
      .then((reports) => sendResponse({ reports }))
      .catch(() => sendResponse({ reports: {} }));
    return true;
  }

  if (message?.type === "PRIVENS_DELETE_REPORT" && typeof message.domain === "string") {
    const domain = message.domain;
    enqueueWrite(async () => {
      const reports = await readReports();
      delete reports[domain];
      await chrome.storage.local.set({ [STORAGE_KEY]: reports });
      return reports;
    })
      .then((reports) => sendResponse({ reports }))
      .catch(() => sendResponse({ reports: {} }));
    return true;
  }

  if (message?.type === "PRIVENS_CLEAR_REPORTS") {
    enqueueWrite(async () => {
      await chrome.storage.local.set({ [STORAGE_KEY]: {} });
      return {};
    })
      .then((reports) => sendResponse({ reports }))
      .catch(() => sendResponse({ reports: {} }));
    return true;
  }

  return false;
});

function toAuditItem(
  c: chrome.cookies.Cookie,
  pageBase: string,
  nowSec: number,
): CookieAuditItem {
  const cookieDomain = c.domain.replace(/^\./, "").toLowerCase();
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
    path: c.path,
    isThirdParty: getBaseDomain(cookieDomain) !== pageBase,
    isPersistent,
    secure: c.secure,
    httpOnly: c.httpOnly,
    sameSite,
    ...(expiresInDays !== undefined ? { expiresInDays } : {}),
  };
}

/**
 * Cookies da página **e** dos domínios externos acionados. Na 1.0.0 só
 * `getAll({ url })` era consultado — que devolve apenas cookies que seriam
 * enviados àquela URL, ou seja, quase nunca um cookie de terceiros de
 * verdade. Consultar os domínios externos (com teto) mostra os cookies que
 * rastreadores e embutidos gravaram durante a visita.
 */
async function auditCookies(
  url: string,
  pageDomain: string,
  externalDomains: string[],
): Promise<CookieAuditItem[]> {
  const pageBase = getBaseDomain(pageDomain);
  const nowSec = Date.now() / 1000;
  const byKey = new Map<string, CookieAuditItem>();

  const add = (cookies: chrome.cookies.Cookie[]) => {
    for (const c of cookies) {
      const key = `${c.domain}|${c.path}|${c.name}`;
      if (!byKey.has(key)) byKey.set(key, toAuditItem(c, pageBase, nowSec));
    }
  };

  add(await chrome.cookies.getAll({ url }).catch(() => []));

  const domains = [...new Set(externalDomains.map(getBaseDomain))]
    .filter((domain) => domain !== pageBase)
    .slice(0, MAX_COOKIE_DOMAINS);
  const batches = await Promise.all(
    domains.map((domain) => chrome.cookies.getAll({ domain }).catch(() => [])),
  );
  for (const batch of batches) add(batch);

  return [...byKey.values()];
}

async function finalizeReport(tabId: number, url: string): Promise<void> {
  const domain = extractHostname(url);
  if (!domain) return;

  await restoreCollectors();
  const existing = tabCollectors.get(tabId);
  // Coletor de outro domínio = navegação trocou no meio; não mistura sinais.
  const collector: TabCollector =
    existing && existing.domain === domain
      ? existing
      : { domain, requests: new Map(), trackers: new Map(), permissions: [] };

  const trackers = [...collector.trackers.values()].sort((a, b) => b.count - a.count);
  const externalRequests = [...collector.requests.values()].sort((a, b) => b.count - a.count);
  const cookies = await auditCookies(
    url,
    domain,
    externalRequests.map((r) => r.domain),
  );
  const permissions = collector.permissions;

  const score = calculatePrivacyScore({ trackers, cookies, externalRequests, permissions });
  const report: DomainAuditReport = {
    domain,
    auditedAt: new Date().toISOString(),
    trackers,
    cookies,
    externalRequests,
    permissions,
    score,
  };

  await enqueueWrite(async () => {
    const allReports = await readReports();
    allReports[domain] = report;
    await chrome.storage.local.set({ [STORAGE_KEY]: pruneReports(allReports) });
  });

  const badgeColor =
    score.level === "good" ? "#0e7c5b" : score.level === "warn" ? "#b45309" : "#b91c1c";
  await chrome.action.setBadgeText({ tabId, text: String(score.score) }).catch(() => {});
  await chrome.action
    .setBadgeBackgroundColor({ tabId, color: badgeColor })
    .catch(() => {});
}

void restoreCollectors();
