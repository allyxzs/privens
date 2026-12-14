import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "../popup/App";
import "../popup/styles.css";
import type { DomainAuditReport } from "../types/privacy";
import { SAMPLE_REPORTS } from "./sample-reports";

/**
 * Demonstração sem extensão: finge a API `chrome.*` com relatórios fictícios
 * para o popup real renderizar igualzinho. Apagar/exportar funciona na
 * memória da página; nada é enviado para lugar nenhum.
 */
const params = new URLSearchParams(location.search);
const domains = Object.keys(SAMPLE_REPORTS);
const activeDomain = domains.includes(params.get("dominio") ?? "")
  ? (params.get("dominio") as string)
  : (domains[0] as string);
const initialTab = params.get("aba") ?? "resumo";
const TABS = ["resumo", "rastreadores", "cookies", "requisicoes", "permissoes", "relatorios"];

let reports: Record<string, DomainAuditReport> = { ...SAMPLE_REPORTS };

const switcher = document.getElementById("domain-switcher");
if (switcher) {
  for (const domain of domains) {
    const link = document.createElement("a");
    link.href = `?dominio=${encodeURIComponent(domain)}`;
    link.textContent = domain;
    if (domain === activeDomain) link.setAttribute("aria-current", "true");
    switcher.append(link);
  }
}

const chromeMock = {
  tabs: {
    query: async () => [{ url: `https://${activeDomain}/` }],
  },
  runtime: {
    sendMessage: async (message: { type: string; domain?: string }) => {
      if (message.type === "PRIVENS_GET_REPORTS") return { reports };
      if (message.type === "PRIVENS_DELETE_REPORT" && message.domain) {
        const { [message.domain]: _removed, ...rest } = reports;
        reports = rest;
        return { reports };
      }
      if (message.type === "PRIVENS_CLEAR_REPORTS") {
        reports = {};
        return { reports };
      }
      return { ok: true };
    },
  },
};

Object.assign(globalThis, { chrome: chromeMock });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App
      initialTab={
        (TABS.includes(initialTab) ? initialTab : "resumo") as
          | "resumo"
          | "rastreadores"
          | "cookies"
          | "requisicoes"
          | "permissoes"
          | "relatorios"
      }
    />
  </StrictMode>,
);
