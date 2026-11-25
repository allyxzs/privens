import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Cookie,
  Download,
  FileBarChart2,
  Globe2,
  KeyRound,
  Radar,
  ShieldCheck,
} from "lucide-react";
import { TRACKER_CATEGORY_LABELS } from "../core/trackers";
import type { DomainAuditReport, PrivacyScoreResult } from "../types/privacy";
import { PrivensLogo } from "./PrivensLogo";

type TabId = "resumo" | "rastreadores" | "cookies" | "requisicoes" | "permissoes" | "relatorios";

function ScoreRing({ score }: { score: PrivacyScoreResult }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score.score / 100) * circumference;

  return (
    <div className={`score-ring score-${score.level}`}>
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
      <div className="score-value">
        <strong>{score.score}</strong>
        <span>de 100</span>
      </div>
    </div>
  );
}

function EmptyState({ children }: { children: string }) {
  return (
    <div className="empty-state">
      <CheckCircle2 size={24} />
      <p>{children}</p>
    </div>
  );
}

export function App() {
  const [reports, setReports] = useState<DomainAuditReport[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("resumo");

  useEffect(() => {
    async function load() {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const activeHost = activeTab?.url ? new URL(activeTab.url).hostname.toLowerCase() : null;

      chrome.runtime.sendMessage({ type: "PRIVENS_GET_REPORTS" }, (response) => {
        const map = (response?.reports as Record<string, DomainAuditReport> | undefined) ?? {};
        const list = Object.values(map).sort((a, b) => b.auditedAt.localeCompare(a.auditedAt));
        setReports(list);
        if (activeHost && map[activeHost]) setSelectedDomain(activeHost);
        else if (list[0]) setSelectedDomain(list[0].domain);
      });
    }
    void load();
  }, []);

  const current = reports.find((report) => report.domain === selectedDomain) ?? reports[0];

  const exportReport = () => {
    if (!current) return;
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `privens-${current.domain}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!current) {
    return (
      <main className="empty-app">
        <PrivensLogo />
        <div className="empty-illustration"><ShieldCheck size={30} /></div>
        <h1>Nada para auditar ainda</h1>
        <p>Navegue em um site HTTP ou HTTPS e abra o Privens novamente para ver a análise deste domínio.</p>
        <span className="local-note"><ShieldCheck size={14} /> Todos os dados ficam no navegador</span>
      </main>
    );
  }

  const tabs: { id: TabId; label: string; count?: number; icon: typeof ShieldCheck }[] = [
    { id: "resumo", label: "Resumo", icon: ShieldCheck },
    { id: "rastreadores", label: "Rastreadores", count: current.trackers.length, icon: Radar },
    { id: "cookies", label: "Cookies", count: current.cookies.length, icon: Cookie },
    { id: "requisicoes", label: "Requisições", count: current.externalRequests.length, icon: Globe2 },
    { id: "permissoes", label: "Permissões", count: current.permissions.filter((p) => p.requestedBySite).length, icon: KeyRound },
    { id: "relatorios", label: "Relatórios", count: reports.length, icon: FileBarChart2 },
  ];

  const scoreMessage = current.score.level === "good"
    ? "Este domínio apresenta poucos sinais de rastreamento."
    : current.score.level === "warn"
      ? "Vale revisar os pontos de atenção encontrados."
      : "Encontramos bastante atividade de rastreamento.";

  return (
    <div className="popup">
      <header className="header">
        <div className="header-top">
          <PrivensLogo />
          <span className={`badge badge-${current.score.level}`}>Nota {current.score.grade}</span>
        </div>
        <div className="domain-row">
          <Globe2 size={15} />
          <span className="domain">{current.domain}</span>
          <span className="audited"><i /> auditado</span>
        </div>
      </header>

      <nav className="tabs" aria-label="Seções do relatório">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              className={`tab ${tab === item.id ? "active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              <Icon size={14} />
              <span>{item.label}</span>
              {typeof item.count === "number" && <small>{item.count}</small>}
            </button>
          );
        })}
      </nav>

      <main className="content">
        {tab === "resumo" && (
          <>
            <section className="score-card">
              <ScoreRing score={current.score} />
              <div>
                <span className="eyebrow">Pontuação de privacidade</span>
                <h2>{current.score.level === "good" ? "Tudo certo por aqui" : current.score.level === "warn" ? "Merece sua atenção" : "Privacidade em risco"}</h2>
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
                return <div className="metric" key={metric.label}><Icon size={15} /><strong>{metric.value}</strong><span>{metric.label}</span></div>;
              })}
            </div>
            <section>
              <div className="section-heading"><h2>Como a nota foi calculada</h2><span>100 pts iniciais</span></div>
              {current.score.criteria.map((criterion) => (
                <div key={criterion.id} className="card criterion">
                  <div className="row"><strong>{criterion.label}</strong><span className="mono">−{criterion.penalty} / −{criterion.maxPenalty}</span></div>
                  <div className="bar"><div className="bar-fill" style={{ width: `${Math.min(100, (criterion.penalty / criterion.maxPenalty) * 100)}%` }} /></div>
                  <p>{criterion.summary}</p>
                </div>
              ))}
            </section>
          </>
        )}

        {tab === "rastreadores" && (
          <>
            <div className="section-intro"><h2>Rastreadores conhecidos</h2><p>Serviços identificados pelo domínio e categoria.</p></div>
            {current.trackers.length === 0 ? <EmptyState>Nenhum rastreador conhecido detectado neste domínio.</EmptyState> : current.trackers.map((tracker) => (
              <div key={tracker.domain} className="card">
                <div className="row"><div><strong>{tracker.name}</strong><div className="mono domain-text">{tracker.domain}</div></div><span className={`badge badge-${tracker.risk === "high" ? "bad" : tracker.risk === "medium" ? "warn" : "good"}`}>{tracker.count}x</span></div>
                <div className="item-meta"><span>{TRACKER_CATEGORY_LABELS[tracker.category]}</span><span>{tracker.owner}</span></div>
              </div>
            ))}
          </>
        )}

        {tab === "cookies" && (
          <>
            <div className="section-intro"><h2>Análise de cookies</h2><p>Origem, duração e proteções de cada cookie.</p></div>
            {current.cookies.length === 0 ? <EmptyState>Nenhum cookie encontrado neste domínio.</EmptyState> : current.cookies.map((cookie) => (
              <div key={`${cookie.domain}-${cookie.name}`} className="card">
                <div className="row"><strong className="mono cookie-name">{cookie.name}</strong><span className={`badge ${cookie.isThirdParty ? "badge-bad" : "badge-good"}`}>{cookie.isThirdParty ? "Terceiros" : "Primário"}</span></div>
                <div className="mono domain-text">{cookie.domain}</div>
                <div className="cookie-details">
                  {[cookie.isPersistent ? `${cookie.expiresInDays ?? 0} dias` : "Sessão", `Secure: ${cookie.secure ? "sim" : "não"}`, `HttpOnly: ${cookie.httpOnly ? "sim" : "não"}`, `SameSite: ${cookie.sameSite}`].map((detail) => <span key={detail}>{detail}</span>)}
                </div>
              </div>
            ))}
          </>
        )}

        {tab === "requisicoes" && (
          <>
            <div className="section-intro"><h2>Requisições externas</h2><p>Destinos acionados durante o carregamento.</p></div>
            {current.externalRequests.length === 0 ? <EmptyState>Nenhuma requisição externa registrada.</EmptyState> : current.externalRequests.map((request) => (
              <div key={request.domain} className="card request-card">
                <div className="request-icon"><Globe2 size={16} /></div>
                <div className="request-main"><strong className="mono">{request.domain}</strong><p>{request.type}{request.trackerName ? ` · ${request.trackerName}` : ""}</p></div>
                <span className="mono">{request.count} req.</span>
              </div>
            ))}
          </>
        )}

        {tab === "permissoes" && (
          <>
            <div className="section-intro"><h2>Permissões solicitadas</h2><p>Acessos sensíveis pedidos pelo site.</p></div>
            {current.permissions.length === 0 ? <EmptyState>Nenhuma permissão monitorada neste domínio.</EmptyState> : current.permissions.map((permission) => (
              <div key={permission.name} className="card row">
                <div><strong>{permission.label}</strong><p>{permission.requestedBySite ? "Solicitada pelo site" : "Não solicitada"}</p></div>
                <span className={`badge ${permission.requestedBySite ? `badge-${permission.sensitivity === "high" ? "bad" : permission.sensitivity === "medium" ? "warn" : "good"}` : "badge-neutral"}`}>{permission.state}</span>
              </div>
            ))}
          </>
        )}

        {tab === "relatorios" && (
          <>
            <div className="section-intro"><h2>Relatórios por domínio</h2><p>Alterne entre as auditorias salvas localmente.</p></div>
            {reports.map((item) => (
              <button key={item.domain} type="button" className={`card report-card ${item.domain === current.domain ? "selected" : ""}`} onClick={() => { setSelectedDomain(item.domain); setTab("resumo"); }}>
                <div className="report-main"><strong className="mono">{item.domain}</strong><p>{item.trackers.length} rastreadores · {item.cookies.length} cookies</p></div>
                <span className={`badge badge-${item.score.level}`}>{item.score.grade} · {item.score.score}</span>
                <ChevronRight size={15} />
              </button>
            ))}
          </>
        )}
      </main>

      <footer className="footer">
        <span><ShieldCheck size={14} /> 100% local · MV3</span>
        <button type="button" className="btn" onClick={exportReport}><Download size={14} /> Exportar relatório</button>
      </footer>
    </div>
  );
}
