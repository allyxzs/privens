import { describe, expect, it } from "vitest";
import {
  extractHostname,
  getBaseDomain,
  isSameSite,
  normalizeHostname,
} from "../src/core/domain";

describe("getBaseDomain", () => {
  it("handles Brazilian compound suffixes (the 1.0.0 bug)", () => {
    expect(getBaseDomain("loja.exemplo.com.br")).toBe("exemplo.com.br");
    expect(getBaseDomain("www.exemplo.com.br")).toBe("exemplo.com.br");
    expect(getBaseDomain("exemplo.com.br")).toBe("exemplo.com.br");
    expect(getBaseDomain("portal.universidade.edu.br")).toBe("universidade.edu.br");
    expect(getBaseDomain("servico.gov.br")).toBe("servico.gov.br");
  });

  it("does not treat different .com.br sites as the same site", () => {
    expect(isSameSite("cdn.loja-a.com.br", "loja-b.com.br")).toBe(false);
    expect(isSameSite("cdn.loja-a.com.br", "www.loja-a.com.br")).toBe(true);
  });

  it("handles other compound suffixes and hosting platforms", () => {
    expect(getBaseDomain("news.bbc.co.uk")).toBe("bbc.co.uk");
    expect(getBaseDomain("allyxzs.github.io")).toBe("allyxzs.github.io");
    expect(isSameSite("allyxzs.github.io", "outra.github.io")).toBe(false);
    expect(getBaseDomain("app.meu-projeto.vercel.app")).toBe("meu-projeto.vercel.app");
  });

  it("keeps plain domains, IPs and localhost intact", () => {
    expect(getBaseDomain("sub.exemplo.com")).toBe("exemplo.com");
    expect(getBaseDomain("exemplo.com")).toBe("exemplo.com");
    expect(getBaseDomain("192.168.0.10")).toBe("192.168.0.10");
    expect(getBaseDomain("localhost")).toBe("localhost");
  });
});

describe("extractHostname / normalizeHostname", () => {
  it("extracts only http/https hostnames", () => {
    expect(extractHostname("https://WWW.Exemplo.com.br/pagina?x=1")).toBe("www.exemplo.com.br");
    expect(extractHostname("chrome://extensions")).toBeNull();
    expect(extractHostname("about:blank")).toBeNull();
    expect(extractHostname("não é url")).toBeNull();
  });

  it("normalizes case, www and trailing dot", () => {
    expect(normalizeHostname("WWW.DoubleClick.NET.")).toBe("doubleclick.net");
    expect(normalizeHostname("  exemplo.com ")).toBe("exemplo.com");
  });
});
