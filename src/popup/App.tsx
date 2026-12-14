import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Cookie,
  Download,
  FileBarChart2,
  Globe2,
  KeyRound,
  LoaderCircle,
  Radar,
  Search,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { filterReports, formatAuditedAt, reportFileName, sortReports } from "../core/reports";
import { TRACKER_CATEGORY_LABELS } from "../core/trackers";
import type { DomainAuditReport, PrivacyScoreResult } from "../types/privacy";
import { PrivensLogo } from "./PrivensLogo";

type TabId = "resumo" | "rastreadores" | "cookies" | "requisicoes" | "permissoes" | "relatorios";

const RISK_ORDER = { high: 0, medium: 1, low: 2 } as const;
const RISK_LABEL = { high: "risco alto", medium: "risco médio", low: "risco baixo" } as const;
const PERMISSION_STATE_LABEL = {
  granted: "concedida",
  denied: "negada",
  prompt: "sem decisão",
} as const;
const REQUEST_TYPE_LABEL: Record<string, string> = {
  script: "script",
  xhr: "requisição de dados",
  image: "imagem",
  sub_frame: "quadro embutido",
  stylesheet: "folha de estilo",
  other: "outro recurso",
};

function ScoreRing({ score }: { score: PrivacyScoreResult }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score.score / 100) * circumference;

  return (
    <div
      className={`score-ring score-${score.level}`}
      role="img"
      aria-label={`Pontuação de privacidade: ${score.score} de 100, nota ${score.grade}`}
    >
      <svg viewBox="0 0 108 108" aria-hidden="true">
        <circle className="score-track" cx="54" cy="54" r={radius} />
        <circle
          className="score-progress"
          cx="54"
          cy="54"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="score-value" aria-hidden="true">
        <strong>{score.score}</strong>
        <span>de 100</span>
      </div>
    </div>
  );
}

function EmptyState({ children }: { children: string }) {
  return (
    <div className="empty-state">
      <CheckCircle2 size={24} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

type LoadState = "loading" | "ready" | "error";

export function App({ initialTab = "resumo" }: { initialTab?: TabId } = {}) {
  const [reports, setReports] = useState<DomainAuditReport[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>(initialTab);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [search, setSearch] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState("");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const applyReports = useCallback(
    (map: Record<string, DomainAuditReport>, preferred?: string | null) => {
      const list = sortReports(Object.values(map));
      setReports(list);
      setSelectedDomain((previous) => {
        if (preferred && map[preferred]) return preferred;
        if (previous && map[previous]) return previous;
        return list[0]?.domain ?? null;
      });
      setLoadState("ready");
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
          throw new Error("sem API de extensão");
        }
        let activeHost: string | null = null;
        try {
          const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (activeTab?.url) {
            const parsed = new URL(activeTab.url);
            if (parsed.protocol === "http:" || parsed.protocol === "https:") {
              activeHost = parsed.hostname.toLowerCase();
            }
          }
        } catch {
          // Aba interna do navegador: mostra o relatório mais recente.
        }
        const response = await chrome.runtime.sendMessage({ type: "PRIVENS_GET_REPORTS" });
        if (cancelled) return;
        applyReports(
          (response?.reports as Record<string, DomainAuditReport> | undefined) ?? {},
          activeHost,
        );
      } catch {
        if (!cancelled) setLoadState("error");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [applyReports]);

  const current = reports.find((report) => report.domain === selectedDomain) ?? reports[0];
  const visibleReports = useMemo(() => filterReports(reports, search), [reports, search]);

  const exportReport = () => {
    if (!current) return;
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = reportFileName(current.domain);
    a.click();
    // Revogar na hora pode cancelar o download em alguns navegadores.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(`Relatório de ${current.domain} exportado em JSON.`);
  };

  const deleteReport = async (domain: string) => {
    try {
      const response = await chrome.runtime.sendMessage({
        type: "PRIVENS_DELETE_REPORT",
        domain,
      });
      applyReports((response?.reports as Record<string, DomainAuditReport>) ?? {});
      setNotice(`Relatório de ${domain} apagado deste navegador.`);
    } catch {
      setNotice("Não foi possível apagar o relatório.");
    }
  };

  const clearReports = async () => {
    try {
      const response = await chrome.runtime.sendMessage({ type: "PRIVENS_CLEAR_REPORTS" });
      applyReports((response?.reports as Record<string, DomainAuditReport>) ?? {});
      setConfirmClear(false);
      setNotice("Todos os relatórios foram apagados deste navegador.");
    } catch {
      setNotice("Não foi possível apagar os relatórios.");
    }
  };

  if (loadState === "loading") {
    return (
      <main className="empty-app" aria-busy="true">
        <PrivensLogo />
        <div className="empty-illustration">
          <LoaderCircle size={30} className="spin" aria-hidden="true" />
        </div>
        <h1>Lendo os relatórios locais…</h1>
        <p>Um instante: o Privens está buscando as auditorias salvas neste navegador.</p>
      </main>
    );
  }

  if (loadState === "error") {
    return (
      <main className="empty-app">
        <PrivensLogo />
        <div className="empty-illustration empty-illustration-warn">
          <TriangleAlert size={30} aria-hidden="true" />
        </div>
        <h1>Não consegui falar com a extensão</h1>
        <p>
          Abra o Privens pelo ícone da barra de ferramentas num navegador Chromium. Para só
          conhecer a interface, rode a demonstração local com <code>npm run dev</code> e abra{" "}
          <code>demo.html</code>.
        </p>
      </main>
    );
  }

  if (!current) {
    return (
      <main className="empty-app">
        <PrivensLogo />
        <div className="empty-illustration">
          <ShieldCheck size={30} aria-hidden="true" />
        </div>
        <h1>Nada para auditar ainda</h1>
        <p>Navegue em um site HTTP ou HTTPS e abra o Privens novamente para ver a análise deste domínio.</p>
        <span className="local-note">
          <ShieldCheck size={14} aria-hidden="true" /> Todos os dados ficam no navegador
        </span>
        <p className="visually-hidden" role="status">{notice}</p>
      </main>
    );
  }

  const tabs: { id: TabId; label: string; count?: number; icon: typeof ShieldCheck }[] = [
    { id: "resumo", label: "Resumo", icon: ShieldCheck },
    { id: "rastreadores", label: "Rastreadores", count: current.trackers.length, icon: Radar },
    { id: "cookies", label: "Cookies", count: current.cookies.length, icon: Cookie },
    { id: "requisicoes", label: "Requisições", count: current.externalRequests.length, icon: Globe2 },
    {
      id: "permissoes",
      label: "Permissões",
      count: current.permissions.filter((p) => p.requestedBySite).length,
      icon: KeyRound,
    },
    { id: "relatorios", label: "Relatórios", count: reports.length, icon: FileBarChart2 },
  ];

  const onTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    let next: number | null = null;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    const target = tabs[next];
    if (!target) return;
    setTab(target.id);
    tabRefs.current[next]?.focus();
  };

  const scoreMessage =
    current.score.level === "good"
      ? "Este domínio apresenta poucos sinais de rastreamento."
      : current.score.level === "warn"
        ? "Vale revisar os pontos de atenção encontrados."
        : "Encontramos bastante atividade de rastreamento.";

  const sortedTrackers = [...current.trackers].sort(
    (a, b) => RISK_ORDER[a.risk] - RISK_ORDER[b.risk] || b.count - a.count,
  );
  const sortedCookies = [...current.cookies].sort(
    (a, b) =>
      Number(b.isThirdParty) - Number(a.isThirdParty) ||
      Number(b.isPersistent && !b.secure) - Number(a.isPersistent && !a.secure) ||
      a.name.localeCompare(b.name),
  );
  const sortedRequests = [...current.externalRequests].sort((a, b) => b.count - a.count);

  return (
    <div className="popup">
      <header className="header">
        <div className="header-top">
          <PrivensLogo />
          <span className={`badge badge-${current.score.level}`}>Nota {current.score.grade}</span>
        </div>
        <div className="domain-row">
          <Globe2 size={15} aria-hidden="true" />
          <span className="domain" title={current.domain}>{current.domain}</span>
          <span className="audited">
            <i aria-hidden="true" /> auditado {formatAuditedAt(current.auditedAt)}
          </span>
        </div>
      </header>

      <div className="tabs" role="tablist" aria-label="Seções do relatório">
        {tabs.map((item, index) => {
          const Icon = item.icon;
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              className={`tab ${selected ? "active" : ""}`}
              onClick={() => setTab(item.id)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
            >
              <Icon size={14} aria-hidden="true" />
              <span>{item.label}</span>
              {typeof item.count === "number" && <small>{item.count}</small>}
            </button>
          );
        })}
      </div>

      <main
        className="content"
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        tabIndex={0}
      >
        {tab === "resumo" && (
          <>
            <section className="score-card">
              <ScoreRing score={current.score} />
              <div>
                <span className="eyebrow">Pontuação de privacidade</span>
                <h2>
                  {current.score.level === "good"
                    ? "Tudo certo por aqui"
                    : current.score.level === "warn"
                      ? "Merece sua atenção"
                      : "Privacidade em risco"}
                </h2>
                <p>{scoreMessage}</p>
              </div>
            </section>
            <div className="metrics">
              {[
                { label: "rastreadores", value: current.trackers.length, icon: Radar },
                { label: "cookies", value: current.cookies.length, icon: Cookie },
                { label: "domínios externos", value: current.externalRequests.length, icon: Globe2 },
              ].map((metric) => {
                const Icon = metric.icon;
                return (
                  <div className="metric" key={metric.label}>
                    <Icon size={15} aria-hidden="true" />
                    <strong>{metric.value}</strong>
                    <span>{metric.label}</span>
                  </div>
                );
              })}
            </div>
            <section>
              <div className="section-heading">
                <h2>Como a nota foi calculada</h2>
                <span>100 pts iniciais</span>
              </div>
              {current.score.criteria.map((criterion) => (
                <div key={criterion.id} className="card criterion">
                  <div className="row">
                    <strong>{criterion.label}</strong>
                    <span className="mono">
                      −{criterion.penalty} / −{criterion.maxPenalty}
                    </span>
                  </div>
                  <div
                    className="bar"
                    role="progressbar"
                    aria-label={`${criterion.label}: penalidade de ${criterion.penalty} de no máximo ${criterion.maxPenalty} pontos`}
                    aria-valuemin={0}
                    aria-valuemax={criterion.maxPenalty}
                    aria-valuenow={criterion.penalty}
                  >
                    <div
                      className="bar-fill"
                      style={{
                        width: `${Math.min(100, (criterion.penalty / criterion.maxPenalty) * 100)}%`,
                      }}
                    />
                  </div>
                  <p>{criterion.summary}</p>
                </div>
              ))}
            </section>
          </>
        )}

        {tab === "rastreadores" && (
          <>
            <div className="section-intro">
              <h2>Rastreadores conhecidos</h2>
              <p>Serviços identificados pelo domínio, do maior risco para o menor.</p>
            </div>
            {sortedTrackers.length === 0 ? (
              <EmptyState>Nenhum rastreador conhecido detectado neste domínio.</EmptyState>
            ) : (
              sortedTrackers.map((tracker) => (
                <div key={tracker.domain} className="card">
                  <div className="row">
                    <div>
                      <strong>{tracker.name}</strong>
                      <div className="mono domain-text">{tracker.domain}</div>
                    </div>
                    <span
                      className={`badge badge-${tracker.risk === "high" ? "bad" : tracker.risk === "medium" ? "warn" : "good"}`}
                    >
                      {tracker.count}x
                    </span>
                  </div>
                  <div className="item-meta">
                    <span>{TRACKER_CATEGORY_LABELS[tracker.category]}</span>
                    <span>{tracker.owner}</span>
                    <span>{RISK_LABEL[tracker.risk]}</span>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {tab === "cookies" && (
          <>
            <div className="section-intro">
              <h2>Análise de cookies</h2>
              <p>Origem, duração e proteções — terceiros e inseguros primeiro.</p>
            </div>
            {sortedCookies.length === 0 ? (
              <EmptyState>Nenhum cookie encontrado neste domínio.</EmptyState>
            ) : (
              sortedCookies.map((cookie) => (
                <div key={`${cookie.domain}|${cookie.path ?? "/"}|${cookie.name}`} className="card">
                  <div className="row">
                    <strong className="mono cookie-name">{cookie.name}</strong>
                    <span className={`badge ${cookie.isThirdParty ? "badge-bad" : "badge-good"}`}>
                      {cookie.isThirdParty ? "Terceiros" : "Primário"}
                    </span>
                  </div>
                  <div className="mono domain-text">
                    {cookie.domain}
                    {cookie.path && cookie.path !== "/" ? cookie.path : ""}
                  </div>
                  <div className="cookie-details">
                    {[
                      cookie.isPersistent ? `${cookie.expiresInDays ?? 0} dias` : "Sessão",
                      `Secure: ${cookie.secure ? "sim" : "não"}`,
                      `HttpOnly: ${cookie.httpOnly ? "sim" : "não"}`,
                      `SameSite: ${cookie.sameSite}`,
                    ].map((detail) => (
                      <span key={detail}>{detail}</span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {tab === "requisicoes" && (
          <>
            <div className="section-intro">
              <h2>Requisições externas</h2>
              <p>Destinos acionados durante o carregamento, os mais chamados primeiro.</p>
            </div>
            {sortedRequests.length === 0 ? (
              <EmptyState>Nenhuma requisição externa registrada.</EmptyState>
            ) : (
              sortedRequests.map((request) => (
                <div key={request.domain} className="card request-card">
                  <div className="request-icon">
                    <Globe2 size={16} aria-hidden="true" />
                  </div>
                  <div className="request-main">
                    <strong className="mono">{request.domain}</strong>
                    <p>
                      {REQUEST_TYPE_LABEL[request.type] ?? request.type}
                      {request.trackerName ? ` · ${request.trackerName}` : ""}
                    </p>
                  </div>
                  <span className="mono">{request.count} req.</span>
                </div>
              ))
            )}
          </>
        )}

        {tab === "permissoes" && (
          <>
            <div className="section-intro">
              <h2>Permissões monitoradas</h2>
              <p>
                Acessos sensíveis e o estado de cada um. “Concedida” ou “negada” indica que o
                site já pediu; “sem decisão” é o estado inicial.
              </p>
            </div>
            {current.permissions.length === 0 ? (
              <EmptyState>Nenhuma permissão monitorada neste domínio.</EmptyState>
            ) : (
              current.permissions.map((permission) => (
                <div key={permission.name} className="card row">
                  <div>
                    <strong>{permission.label}</strong>
                    <p>
                      {permission.requestedBySite
                        ? "Decisão já registrada para este site"
                        : "Nenhuma decisão registrada"}
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      permission.requestedBySite
                        ? `badge-${permission.sensitivity === "high" ? "bad" : permission.sensitivity === "medium" ? "warn" : "good"}`
                        : "badge-neutral"
                    }`}
                  >
                    {PERMISSION_STATE_LABEL[permission.state]}
                  </span>
                </div>
              ))
            )}
          </>
        )}

        {tab === "relatorios" && (
          <>
            <div className="section-intro">
              <h2>Relatórios por domínio</h2>
              <p>
                Auditorias salvas só neste navegador (até 50, as mais recentes). Apague quando
                quiser — ferramenta de privacidade também esquece.
              </p>
            </div>
            <label className="search-box">
              <Search size={14} aria-hidden="true" />
              <span className="visually-hidden">Buscar relatório por domínio</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar domínio…"
              />
            </label>
            {visibleReports.length === 0 ? (
              <EmptyState>Nenhum relatório combina com essa busca.</EmptyState>
            ) : (
              visibleReports.map((item) => (
                <div
                  key={item.domain}
                  className={`card report-card ${item.domain === current.domain ? "selected" : ""}`}
                >
                  <button
                    type="button"
                    className="report-open"
                    aria-label={`Abrir relatório de ${item.domain}, nota ${item.score.grade}, ${item.score.score} pontos`}
                    onClick={() => {
                      setSelectedDomain(item.domain);
                      setTab("resumo");
                    }}
                  >
                    <div className="report-main">
                      <strong className="mono">{item.domain}</strong>
                      <p>
                        {item.trackers.length} rastreadores · {item.cookies.length} cookies ·{" "}
                        {formatAuditedAt(item.auditedAt)}
                      </p>
                    </div>
                    <span className={`badge badge-${item.score.level}`}>
                      {item.score.grade} · {item.score.score}
                    </span>
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Apagar relatório de ${item.domain}`}
                    onClick={() => void deleteReport(item.domain)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
            {confirmClear ? (
              <div className="card confirm-card" role="alertdialog" aria-label="Confirmar apagar todos os relatórios">
                <p>Apagar os {reports.length} relatórios salvos? Isso não tem volta.</p>
                <div className="confirm-actions">
                  <button type="button" className="btn btn-danger" onClick={() => void clearReports()}>
                    Apagar tudo
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirmClear(false)}>
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirmClear(true)}>
                <Trash2 size={14} aria-hidden="true" /> Apagar todos os relatórios
              </button>
            )}
          </>
        )}
      </main>

      <footer className="footer">
        <span>
          <ShieldCheck size={14} aria-hidden="true" /> 100% local · MV3
        </span>
        <button type="button" className="btn" onClick={exportReport}>
          <Download size={14} aria-hidden="true" /> Exportar relatório
        </button>
      </footer>
      <p className="visually-hidden" role="status">{notice}</p>
    </div>
  );
}
