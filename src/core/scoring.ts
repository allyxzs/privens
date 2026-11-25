import type {
  CookieAuditItem,
  ExternalRequestItem,
  PermissionAuditItem,
  PrivacyScoreResult,
  ScoreCriterion,
  TrackerMatch,
} from "../types/privacy";

export interface AuditInput {
  trackers: TrackerMatch[];
  cookies: CookieAuditItem[];
  externalRequests: ExternalRequestItem[];
  permissions: PermissionAuditItem[];
}

export function calculatePrivacyScore(input: AuditInput): PrivacyScoreResult {
  const trackerPenaltyRaw = input.trackers.reduce((acc, tracker) => {
    if (tracker.risk === "high") return acc + 10;
    if (tracker.risk === "medium") return acc + 6;
    return acc + 3;
  }, 0);
  const trackerPenalty = Math.min(40, trackerPenaltyRaw);

  const thirdPartyCookies = input.cookies.filter((c) => c.isThirdParty).length;
  const insecurePersistent = input.cookies.filter((c) => c.isPersistent && !c.secure).length;
  const cookiePenalty = Math.min(25, thirdPartyCookies * 5 + insecurePersistent * 3);

  const thirdPartyDomains = input.externalRequests.length;
  const requestPenalty = Math.min(20, Math.floor(thirdPartyDomains * 2.5));

  const requestedPermissions = input.permissions.filter((p) => p.requestedBySite);
  const permissionPenaltyRaw = requestedPermissions.reduce((acc, p) => {
    if (p.sensitivity === "high") return acc + 7;
    if (p.sensitivity === "medium") return acc + 4;
    return acc + 2;
  }, 0);
  const permissionPenalty = Math.min(15, permissionPenaltyRaw);

  const totalPenalty = trackerPenalty + cookiePenalty + requestPenalty + permissionPenalty;
  const score = Math.max(0, 100 - totalPenalty);

  const grade: PrivacyScoreResult["grade"] =
    score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "F";

  const level: PrivacyScoreResult["level"] =
    score >= 75 ? "good" : score >= 50 ? "warn" : "bad";

  const criteria: ScoreCriterion[] = [
    {
      id: "trackers",
      label: "Rastreadores conhecidos",
      maxPenalty: 40,
      penalty: trackerPenalty,
      summary:
        input.trackers.length === 0
          ? "Nenhum rastreador conhecido detectado."
          : `${input.trackers.length} rastreador(es) identificados neste domínio.`,
    },
    {
      id: "cookies",
      label: "Análise de cookies",
      maxPenalty: 25,
      penalty: cookiePenalty,
      summary:
        thirdPartyCookies === 0 && insecurePersistent === 0
          ? `${input.cookies.length} cookie(s) primários sem alertas.`
          : `${thirdPartyCookies} de terceiros e ${insecurePersistent} persistente(s) sem Secure.`,
    },
    {
      id: "requests",
      label: "Requisições externas",
      maxPenalty: 20,
      penalty: requestPenalty,
      summary: `${thirdPartyDomains} domínio(s) externo(s) acionados durante o carregamento.`,
    },
    {
      id: "permissions",
      label: "Permissões solicitadas",
      maxPenalty: 15,
      penalty: permissionPenalty,
      summary:
        requestedPermissions.length === 0
          ? "Nenhuma permissão sensível solicitada."
          : `${requestedPermissions.length} permissão(ões) solicitada(s) pelo site.`,
    },
  ];

  return { score, grade, level, criteria };
}