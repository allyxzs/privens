import type { DomainAuditReport } from "../types/privacy";

/** Teto de relatórios guardados localmente (os mais recentes vencem). */
export const MAX_STORED_REPORTS = 50;

/** Ordena do mais recente para o mais antigo, sem mutar a entrada. */
export function sortReports(reports: DomainAuditReport[]): DomainAuditReport[] {
  return [...reports].sort((a, b) => b.auditedAt.localeCompare(a.auditedAt));
}

/**
 * Mantém só os `max` relatórios mais recentes. A 1.0.0 guardava um
 * relatório por domínio para sempre, sem teto — o armazenamento local
 * crescia sem limite e a lista ficava inutilizável.
 */
export function pruneReports(
  reports: Record<string, DomainAuditReport>,
  max: number = MAX_STORED_REPORTS,
): Record<string, DomainAuditReport> {
  const sorted = sortReports(Object.values(reports));
  const kept = sorted.slice(0, Math.max(0, max));
  return Object.fromEntries(kept.map((report) => [report.domain, report]));
}

/** Filtra relatórios por trecho do domínio (sem acento/caixa). */
export function filterReports(
  reports: DomainAuditReport[],
  query: string,
): DomainAuditReport[] {
  const needle = query
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (!needle) return reports;
  return reports.filter((report) =>
    report.domain
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .includes(needle),
  );
}

/** "agora", "há 5 min", "há 2 h", "há 3 dias" ou a data curta. */
export function formatAuditedAt(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "data desconhecida";
  const diffMs = now.getTime() - then.getTime();
  if (diffMs < 60_000) return "agora mesmo";
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? "há 1 dia" : `há ${days} dias`;
  return then.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Nome de arquivo seguro para exportar um relatório. */
export function reportFileName(domain: string): string {
  const safe = domain.toLowerCase().replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "");
  return `privens-${safe || "relatorio"}.json`;
}
