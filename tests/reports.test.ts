import { describe, expect, it } from "vitest";
import {
  filterReports,
  formatAuditedAt,
  pruneReports,
  reportFileName,
  sortReports,
} from "../src/core/reports";
import { calculatePrivacyScore } from "../src/core/scoring";
import type { DomainAuditReport } from "../src/types/privacy";

function report(domain: string, auditedAt: string): DomainAuditReport {
  return {
    domain,
    auditedAt,
    trackers: [],
    cookies: [],
    externalRequests: [],
    permissions: [],
    score: calculatePrivacyScore({
      trackers: [],
      cookies: [],
      externalRequests: [],
      permissions: [],
    }),
  };
}

describe("pruneReports / sortReports", () => {
  it("keeps only the most recent reports up to the cap", () => {
    const reports = Object.fromEntries(
      Array.from({ length: 60 }, (_, i) => {
        const domain = `site-${i}.com`;
        return [domain, report(domain, `2026-12-${String((i % 28) + 1).padStart(2, "0")}T00:00:00.000Z`)];
      }),
    );
    const pruned = pruneReports(reports, 50);
    expect(Object.keys(pruned)).toHaveLength(50);
  });

  it("sorts newest first without mutating the input", () => {
    const input = [
      report("a.com", "2026-12-01T00:00:00.000Z"),
      report("b.com", "2026-12-03T00:00:00.000Z"),
      report("c.com", "2026-12-02T00:00:00.000Z"),
    ];
    expect(sortReports(input).map((r) => r.domain)).toEqual(["b.com", "c.com", "a.com"]);
    expect(input[0]?.domain).toBe("a.com");
  });
});

describe("filterReports", () => {
  const reports = [report("jornal-exemplo.com.br", "2026-12-01T00:00:00.000Z"), report("blog-limpo.org", "2026-12-01T00:00:00.000Z")];

  it("matches by domain substring, ignoring case", () => {
    expect(filterReports(reports, "JORNAL").map((r) => r.domain)).toEqual([
      "jornal-exemplo.com.br",
    ]);
    expect(filterReports(reports, "  ")).toHaveLength(2);
    expect(filterReports(reports, "nada")).toHaveLength(0);
  });
});

describe("formatAuditedAt / reportFileName", () => {
  const now = new Date("2026-12-14T15:00:00.000Z");

  it("formats relative times in pt-BR", () => {
    expect(formatAuditedAt("2026-12-14T14:59:30.000Z", now)).toBe("agora mesmo");
    expect(formatAuditedAt("2026-12-14T14:45:00.000Z", now)).toBe("há 15 min");
    expect(formatAuditedAt("2026-12-14T12:00:00.000Z", now)).toBe("há 3 h");
    expect(formatAuditedAt("2026-12-13T15:00:00.000Z", now)).toBe("há 1 dia");
    expect(formatAuditedAt("lixo", now)).toBe("data desconhecida");
  });

  it("builds a safe export file name", () => {
    expect(reportFileName("jornal-exemplo.com.br")).toBe("privens-jornal-exemplo.com.br.json");
    expect(reportFileName("domínio com espaços!")).toBe("privens-dom-nio-com-espa-os.json");
  });
});
