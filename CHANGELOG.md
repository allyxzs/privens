# Changelog

Todas as mudanças relevantes do Privens, da mais recente para a mais antiga.
O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/)
e o versionamento é o [SemVer](https://semver.org/lang/pt-BR/).

## [1.1.0] — 2026-12-14

Super update: correções de verdade na auditoria, privacidade dos próprios
relatórios e uma demonstração interativa.

### Corrigido

- **Domínios `com.br` (e afins) eram auditados errado.** O domínio base era
  calculado pegando os dois últimos rótulos: `loja.exemplo.com.br` virava
  `com.br`, então requisições e cookies de qualquer outro site `*.com.br`
  eram tratados como "do mesmo site" e escapavam da auditoria. Agora há um
  módulo de domínios (`src/core/domain.ts`) com sufixos compostos
  (`com.br`, `co.uk`, `github.io` etc.), IPs e localhost tratados à parte.
- **Cookies de terceiros quase nunca apareciam.** Só `cookies.getAll({ url })`
  era consultado — que devolve apenas cookies que seriam enviados àquela
  URL. Agora os domínios externos acionados também são consultados (teto de
  25), mostrando os cookies que rastreadores e embutidos gravaram.
- **Service worker MV3 esquecia a coleta ao dormir.** Os coletores por aba
  viviam só em memória; quando o worker dormia, requisições e rastreadores
  já coletados sumiam do relatório. Agora o estado é espelhado em
  `chrome.storage.session` e restaurado ao acordar.
- **Corrida ao gravar relatórios.** Duas abas finalizando ao mesmo tempo
  faziam ler-modificar-gravar concorrente e uma apagava o relatório da
  outra. As escritas agora passam por uma fila.
- **Sinal de outra página misturado no relatório.** Mensagens de permissões
  e coletores de um domínio anterior (navegação trocada no meio) eram
  aceitos sem conferir o domínio atual.
- **Nota antiga pendurada no ícone** durante a navegação: o badge agora é
  limpo ao começar a carregar e em páginas não-HTTP.
- **Rastreador contado em dobro** na pontuação quando aparecia duplicado, e
  textos como "1 rastreador(es)" viraram pluralização de verdade em pt-BR.
- **Exportação podia ser cancelada** pela revogação imediata da URL do
  blob; agora há uma espera, e o nome do arquivo é higienizado.
- Popup piscava "Nada para auditar ainda" enquanto carregava; ganhou
  estados próprios de carregamento e de erro (fora da extensão).

### Adicionado

- **Apagar relatórios** — um por um ou todos de uma vez (com confirmação),
  direto na aba Relatórios. Ferramenta de privacidade também esquece.
- **Busca de relatórios** por domínio e **teto de 50 relatórios** guardados
  (os mais recentes), em vez de crescimento sem limite.
- **Demonstração interativa** (`demo.html`): o popup real rodando com três
  domínios fictícios e a nota calculada pelo motor de verdade — sem
  instalar a extensão. Aceita `?dominio=` e `?aba=`.
- **Catálogo de rastreadores ampliado** de 18 para 42 entradas (Xandr,
  Trade Desk, PubMatic, FullStory, LogRocket, Pinterest, Snap, Microsoft
  UET, Yandex Metrica e mais), com padrões específicos vencendo os
  genéricos (`ct.pinterest.com` antes de `pinterest.com`).
- Permissões se atualizam ao vivo: conceder ou negar algo com a página
  aberta reflete no relatório sem recarregar.
- Horário relativo da auditoria ("auditado há 5 min"), ordenações úteis
  (risco, terceiros primeiro, mais chamados) e rótulos em pt-BR para
  estados de permissão e tipos de requisição.
- Validação das mensagens do content script no service worker.

### Acessibilidade e visual

- Identidade própria aprofundada: tinta profunda + verde-lente, anéis de
  lente no cartão da nota e **tema escuro** via `prefers-color-scheme`.
- Abas com padrão ARIA completo (`tablist`/`tab`/`tabpanel`, setas do
  teclado, Home/End), foco visível de 3px, `prefers-reduced-motion`,
  anel de nota e barras de penalidade com rótulos para leitor de tela.

### Testes

- De 3 para **18 testes** (Vitest): domínios compostos, tetos e fronteiras
  da pontuação, deduplicação, catálogo, poda/busca/ordenação de relatórios
  e formatação de datas.

## [1.0.0] — 2026-12-12

- Primeira versão: extensão Manifest V3 (TypeScript + React + Vite) com
  identificação de rastreadores conhecidos, análise de cookies,
  monitoramento de requisições externas, auditoria de permissões,
  pontuação transparente de 0 a 100 (notas A–F), relatórios locais por
  domínio em `chrome.storage.local` e exportação em JSON.
