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

function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm;
}

export function calculatePrivacyScore(input: AuditInput): PrivacyScoreResult {
  // Um mesmo rastreador contado duas vezes (ex.: subdomínios diferentes do
  // mesmo padrão) não pode penalizar em dobro: vale um por domínio.
  const uniqueTrackers = [...new Map(input.trackers.map((t) => [t.domain, t])).values()];

  const trackerPenaltyRaw = uniqueTrackers.reduce((acc, tracker) => {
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
        uniqueTrackers.length === 0
          ? "Nenhum rastreador conhecido detectado."
          : `${uniqueTrackers.length} ${plural(uniqueTrackers.length, "rastreador identificado", "rastreadores identificados")} neste domínio.`,
    },
    {
      id: "cookies",
      label: "Análise de cookies",
      maxPenalty: 25,
      penalty: cookiePenalty,
      summary:
        thirdPartyCookies === 0 && insecurePersistent === 0
          ? input.cookies.length === 0
            ? "Nenhum cookie encontrado."
            : `${input.cookies.length} ${plural(input.cookies.length, "cookie primário", "cookies primários")} sem alertas.`
          : `${thirdPartyCookies} de terceiros e ${insecurePersistent} ${plural(insecurePersistent, "persistente", "persistentes")} sem Secure.`,
    },
    {
      id: "requests",
      label: "Requisições externas",
      maxPenalty: 20,
      penalty: requestPenalty,
      summary: `${thirdPartyDomains} ${plural(thirdPartyDomains, "domínio externo acionado", "domínios externos acionados")} durante o carregamento.`,
    },
    {
      id: "permissions",
      label: "Permissões solicitadas",
      maxPenalty: 15,
      penalty: permissionPenalty,
      summary:
        requestedPermissions.length === 0
          ? "Nenhuma permissão sensível solicitada."
          : `${requestedPermissions.length} ${plural(requestedPermissions.length, "permissão com decisão registrada", "permissões com decisão registrada")} (concedida ou negada).`,
    },
  ];

  return { score, grade, level, criteria };
}