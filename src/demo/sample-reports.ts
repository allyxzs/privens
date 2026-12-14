import { calculatePrivacyScore } from "../core/scoring";
import type {
  CookieAuditItem,
  DomainAuditReport,
  ExternalRequestItem,
  PermissionAuditItem,
  TrackerMatch,
} from "../types/privacy";

/**
 * Relatórios fictícios da demonstração. Os dados são inventados, mas a nota
 * é calculada pelo motor real (`calculatePrivacyScore`) — a demo mostra
 * exatamente o que a extensão mostraria com esses sinais.
 */
function buildReport(
  domain: string,
  minutesAgo: number,
  trackers: TrackerMatch[],
  cookies: CookieAuditItem[],
  externalRequests: ExternalRequestItem[],
  permissions: PermissionAuditItem[],
): DomainAuditReport {
  return {
    domain,
    auditedAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    trackers,
    cookies,
    externalRequests,
    permissions,
    score: calculatePrivacyScore({ trackers, cookies, externalRequests, permissions }),
  };
}

const basePermissions: PermissionAuditItem[] = [
  { name: "geolocation", label: "Localização", state: "prompt", requestedBySite: false, sensitivity: "high" },
  { name: "camera", label: "Câmera", state: "prompt", requestedBySite: false, sensitivity: "high" },
  { name: "microphone", label: "Microfone", state: "prompt", requestedBySite: false, sensitivity: "high" },
  { name: "notifications", label: "Notificações", state: "prompt", requestedBySite: false, sensitivity: "medium" },
  { name: "clipboard-read", label: "Área de transferência", state: "prompt", requestedBySite: false, sensitivity: "medium" },
  { name: "persistent-storage", label: "Armazenamento persistente", state: "prompt", requestedBySite: false, sensitivity: "low" },
];

function withPermissions(
  overrides: Partial<Record<PermissionAuditItem["name"], PermissionAuditItem["state"]>>,
): PermissionAuditItem[] {
  return basePermissions.map((permission) => {
    const state = overrides[permission.name] ?? permission.state;
    return { ...permission, state, requestedBySite: state !== "prompt" };
  });
}

export const SAMPLE_REPORTS: Record<string, DomainAuditReport> = Object.fromEntries(
  [
    buildReport(
      "jornal-exemplo.com.br",
      4,
      [
        { domain: "doubleclick.net", name: "DoubleClick Ads", owner: "Google", category: "advertising", risk: "high", count: 14 },
        { domain: "connect.facebook.net", name: "Meta Pixel", owner: "Meta", category: "social", risk: "high", count: 3 },
        { domain: "hotjar.com", name: "Hotjar Replay", owner: "Contentsquare", category: "session-replay", risk: "high", count: 2 },
        { domain: "google-analytics.com", name: "Google Analytics", owner: "Google", category: "analytics", risk: "medium", count: 6 },
        { domain: "taboola.com", name: "Taboola", owner: "Taboola", category: "advertising", risk: "high", count: 5 },
      ],
      [
        { name: "IDE", domain: ".doubleclick.net", path: "/", isThirdParty: true, isPersistent: true, secure: true, httpOnly: true, sameSite: "none", expiresInDays: 390 },
        { name: "_fbp", domain: ".jornal-exemplo.com.br", path: "/", isThirdParty: false, isPersistent: true, secure: true, httpOnly: false, sameSite: "lax", expiresInDays: 90 },
        { name: "sessao", domain: "jornal-exemplo.com.br", path: "/", isThirdParty: false, isPersistent: false, secure: false, httpOnly: true, sameSite: "unspecified" },
        { name: "preferencias", domain: ".jornal-exemplo.com.br", path: "/", isThirdParty: false, isPersistent: true, secure: false, httpOnly: false, sameSite: "lax", expiresInDays: 365 },
      ],
      [
        { domain: "stats.g.doubleclick.net", type: "script", count: 14, isTracker: true, trackerName: "DoubleClick Ads" },
        { domain: "connect.facebook.net", type: "script", count: 3, isTracker: true, trackerName: "Meta Pixel" },
        { domain: "www.google-analytics.com", type: "xhr", count: 6, isTracker: true, trackerName: "Google Analytics" },
        { domain: "cdn.taboola.com", type: "image", count: 5, isTracker: true, trackerName: "Taboola" },
        { domain: "static.hotjar.com", type: "script", count: 2, isTracker: true, trackerName: "Hotjar Replay" },
        { domain: "fonts.googleapis.com", type: "stylesheet", count: 1, isTracker: false },
        { domain: "imagens.cdn-exemplo.net", type: "image", count: 22, isTracker: false },
      ],
      withPermissions({ notifications: "denied", geolocation: "denied" }),
    ),
    buildReport(
      "loja-exemplo.com.br",
      47,
      [
        { domain: "google-analytics.com", name: "Google Analytics", owner: "Google", category: "analytics", risk: "medium", count: 4 },
        { domain: "analytics.tiktok.com", name: "TikTok Pixel", owner: "ByteDance", category: "advertising", risk: "high", count: 2 },
      ],
      [
        { name: "carrinho", domain: "loja-exemplo.com.br", path: "/", isThirdParty: false, isPersistent: true, secure: true, httpOnly: true, sameSite: "lax", expiresInDays: 30 },
        { name: "_ga", domain: ".loja-exemplo.com.br", path: "/", isThirdParty: false, isPersistent: true, secure: true, httpOnly: false, sameSite: "lax", expiresInDays: 730 },
      ],
      [
        { domain: "www.google-analytics.com", type: "xhr", count: 4, isTracker: true, trackerName: "Google Analytics" },
        { domain: "analytics.tiktok.com", type: "script", count: 2, isTracker: true, trackerName: "TikTok Pixel" },
        { domain: "pagamentos.exemplo.com", type: "sub_frame", count: 1, isTracker: false },
      ],
      withPermissions({ notifications: "granted" }),
    ),
    buildReport(
      "blog-limpo.org",
      180,
      [],
      [
        { name: "tema", domain: "blog-limpo.org", path: "/", isThirdParty: false, isPersistent: true, secure: true, httpOnly: false, sameSite: "strict", expiresInDays: 180 },
      ],
      [],
      withPermissions({}),
    ),
  ].map((report) => [report.domain, report]),
);
