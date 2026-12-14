/**
 * Utilidades de domínio do Privens.
 *
 * A versão 1.0.0 calculava o "domínio base" pegando sempre os dois últimos
 * rótulos do hostname. Isso quebra em sufixos públicos compostos — muito
 * comuns no Brasil: `loja.exemplo.com.br` virava `com.br`, então qualquer
 * outro site `*.com.br` era tratado como "mesmo site" e suas requisições
 * e cookies escapavam da auditoria. Aqui mantemos uma lista dos sufixos
 * compostos mais frequentes (não é a Public Suffix List completa — ver
 * limites no README) e tratamos IPs e localhost como domínio próprio.
 */

const MULTI_PART_SUFFIXES = new Set([
  // Brasil
  "com.br", "net.br", "org.br", "gov.br", "edu.br", "mil.br", "art.br",
  "blog.br", "dev.br", "eco.br", "emp.br", "esp.br", "etc.br", "far.br",
  "fm.br", "fot.br", "ggf.br", "imb.br", "ind.br", "inf.br", "jor.br",
  "jus.br", "leg.br", "lel.br", "mat.br", "med.br", "mus.br", "not.br",
  "ntr.br", "odo.br", "ppg.br", "pro.br", "psc.br", "psi.br", "qsl.br",
  "rec.br", "slg.br", "srv.br", "tmp.br", "trd.br", "tur.br", "tv.br",
  "vet.br", "vlog.br", "zlg.br",
  // Reino Unido / Commonwealth
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk", "net.uk", "sch.uk",
  "co.nz", "org.nz", "net.nz", "ac.nz", "govt.nz",
  "com.au", "net.au", "org.au", "edu.au", "gov.au", "asn.au", "id.au",
  "co.za", "org.za", "net.za", "gov.za", "ac.za",
  "co.in", "com.in", "net.in", "org.in", "ac.in", "gov.in",
  // Ásia
  "co.jp", "or.jp", "ne.jp", "ac.jp", "go.jp",
  "co.kr", "or.kr", "ne.kr", "ac.kr", "go.kr",
  "com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn", "ac.cn",
  "com.tw", "net.tw", "org.tw", "gov.tw", "edu.tw",
  "com.hk", "net.hk", "org.hk", "gov.hk", "edu.hk",
  "com.sg", "net.sg", "org.sg", "gov.sg", "edu.sg",
  "co.id", "or.id", "ac.id", "go.id", "sch.id", "web.id",
  "com.my", "net.my", "org.my", "gov.my", "edu.my",
  "co.th", "or.th", "ac.th", "go.th", "net.th",
  "com.vn", "net.vn", "org.vn", "gov.vn", "edu.vn",
  "com.ph", "net.ph", "org.ph", "gov.ph",
  // América Latina e Europa
  "com.ar", "net.ar", "org.ar", "gob.ar", "edu.ar",
  "com.mx", "net.mx", "org.mx", "gob.mx", "edu.mx",
  "com.co", "net.co", "org.co", "gov.co", "edu.co",
  "com.pe", "net.pe", "org.pe", "gob.pe", "edu.pe",
  "com.cl", "net.cl", "org.cl", "gob.cl", "gov.cl",
  "com.uy", "net.uy", "org.uy", "gub.uy",
  "com.py", "net.py", "org.py", "gov.py",
  "com.ve", "net.ve", "org.ve", "gob.ve",
  "com.ec", "net.ec", "org.ec", "gob.ec",
  "com.bo", "net.bo", "org.bo", "gob.bo",
  "com.gt", "com.do", "com.pa", "com.cu", "com.ni", "com.sv", "com.hn",
  "com.es", "org.es", "gob.es",
  "com.pt", "org.pt", "gov.pt", "edu.pt",
  "com.tr", "net.tr", "org.tr", "gov.tr", "edu.tr",
  "com.pl", "net.pl", "org.pl", "gov.pl", "edu.pl",
  "com.ru", "net.ru", "org.ru",
  "com.ua", "net.ua", "org.ua", "gov.ua", "edu.ua",
  "co.il", "org.il", "net.il", "gov.il", "ac.il",
  "com.eg", "net.eg", "org.eg", "gov.eg", "edu.eg",
  "com.ng", "net.ng", "org.ng", "gov.ng",
  "com.pk", "net.pk", "org.pk", "gov.pk", "edu.pk",
  "com.bd", "net.bd", "org.bd", "gov.bd",
  // Plataformas de hospedagem (cada subdomínio é um "site" distinto)
  "github.io", "gitlab.io", "netlify.app", "vercel.app", "pages.dev",
  "workers.dev", "web.app", "firebaseapp.com", "herokuapp.com",
  "azurewebsites.net", "cloudfront.net", "s3.amazonaws.com",
  "blogspot.com", "wordpress.com", "tumblr.com", "wixsite.com",
  "sites.google.com", "repl.co", "replit.app", "glitch.me",
]);

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** Normaliza um hostname: minúsculas, sem ponto final, sem `www.`. */
export function normalizeHostname(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
}

/** Extrai o hostname de uma URL http/https; `null` para o resto. */
export function extractHostname(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.hostname.toLowerCase().replace(/\.$/, "") || null;
  } catch {
    return null;
  }
}

/**
 * Domínio registrável aproximado ("site"): `a.b.exemplo.com.br` →
 * `exemplo.com.br`; `user.github.io` → `user.github.io`.
 */
export function getBaseDomain(hostname: string): string {
  const host = normalizeHostname(hostname);
  if (!host || host === "localhost" || IPV4.test(host) || host.includes(":")) {
    return host;
  }
  const parts = host.split(".").filter(Boolean);
  if (parts.length <= 2) return host;
  const lastTwo = parts.slice(-2).join(".");
  if (MULTI_PART_SUFFIXES.has(lastTwo)) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}

/** `true` se os dois hostnames pertencem ao mesmo site (domínio base). */
export function isSameSite(a: string, b: string): boolean {
  return getBaseDomain(a) === getBaseDomain(b);
}
