export type TrackerCategory =
  | "analytics"
  | "advertising"
  | "social"
  | "fingerprinting"
  | "session-replay";

export interface TrackerMatch {
  domain: string;
  name: string;
  owner: string;
  category: TrackerCategory;
  risk: "low" | "medium" | "high";
  count: number;
}

export interface CookieAuditItem {
  name: string;
  domain: string;
  /** Caminho do cookie — distingue cookies homônimos no mesmo domínio. */
  path?: string;
  isThirdParty: boolean;
  isPersistent: boolean;
  secure: boolean;
  httpOnly: boolean;
  sameSite: "strict" | "lax" | "none" | "unspecified";
  expiresInDays?: number;
}

export interface ExternalRequestItem {
  domain: string;
  type: "script" | "xhr" | "image" | "sub_frame" | "stylesheet" | "other";
  count: number;
  isTracker: boolean;
  trackerName?: string;
}

export interface PermissionAuditItem {
  name:
    | "geolocation"
    | "camera"
    | "microphone"
    | "notifications"
    | "clipboard-read"
    | "persistent-storage";
  label: string;
  state: "granted" | "prompt" | "denied";
  /**
   * `true` quando já existe uma decisão (concedida/negada) — sinal de que o
   * site pediu a permissão em algum momento. A Permissions API não expõe o
   * pedido em si; ver limites no README.
   */
  requestedBySite: boolean;
  sensitivity: "low" | "medium" | "high";
}

export interface ScoreCriterion {
  id: "trackers" | "cookies" | "requests" | "permissions";
  label: string;
  maxPenalty: number;
  penalty: number;
  summary: string;
}

export interface PrivacyScoreResult {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  level: "good" | "warn" | "bad";
  criteria: ScoreCriterion[];
}

export interface DomainAuditReport {
  domain: string;
  auditedAt: string;
  trackers: TrackerMatch[];
  cookies: CookieAuditItem[];
  externalRequests: ExternalRequestItem[];
  permissions: PermissionAuditItem[];
  score: PrivacyScoreResult;
}