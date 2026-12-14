<p align="center">
  <img src="docs/images/privens-logo.png" alt="Privens" width="640" />
</p>

<h1 align="center">Auditor de privacidade digital</h1>

<p align="center">
  <strong>Privacidade digital, sem letras miúdas.</strong><br />
  A lente que enxerga o rastreador invisível: uma extensão que transforma a atividade
  escondida dos sites em relatórios claros, locais e compreensíveis.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/vers%C3%A3o-1.1.0-0B6E57?style=flat-square" alt="Versão 1.1.0" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Manifest-V3-0B6E57?style=flat-square" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/testes-18%20passando-16845B?style=flat-square" alt="18 testes passando" />
  <img src="https://img.shields.io/badge/Licen%C3%A7a-MIT-16845B?style=flat-square" alt="Licença MIT" />
</p>

---

## Por que o Privens existe?

Durante a navegação, scripts de publicidade, cookies de terceiros, conexões externas e
pedidos de permissão acontecem sem que a pessoa consiga acompanhar. O Privens reúne esses
sinais em uma interface amigável, explica o impacto de cada um e resume tudo numa nota de
**0 a 100** (conceitos de **A a F**) por domínio.

Toda a auditoria acontece **localmente no navegador**. Nenhuma URL visitada, cookie ou
relatório é enviado para servidores externos — não há conta, telemetria nem servidor de
coleta. E como ferramenta de privacidade também esquece, você pode apagar um relatório ou
todos eles quando quiser.

## Demonstração

<p align="center">
  <img src="assets/demo.gif" alt="Demonstração do Privens alternando entre resumo, rastreadores, cookies e relatórios" width="860" />
</p>

A demonstração interativa roda o popup de verdade com três domínios fictícios — um jornal
cheio de rastreadores (nota F), uma loja intermediária (nota B) e um blog limpo (nota A) —
com a nota calculada pelo motor real de pontuação:

```bash
npm install
npm run build
npx serve dist        # ou qualquer servidor estático
# abra /demo.html  (aceita ?dominio=blog-limpo.org e ?aba=cookies)
```

| Resumo e nota | Rastreadores conhecidos |
| :---: | :---: |
| <img src="assets/print-resumo.png" alt="Resumo com pontuação de privacidade e critérios transparentes" width="430" /> | <img src="assets/print-rastreadores.png" alt="Lista de rastreadores com dono, categoria e risco" width="430" /> |

| Cookies de terceiros | Relatórios por domínio |
| :---: | :---: |
| <img src="assets/print-cookies.png" alt="Cookies primários e de terceiros com suas proteções" width="430" /> | <img src="assets/print-relatorios.png" alt="Histórico local de relatórios com busca e exclusão" width="430" /> |

## Funcionalidades

- **Identificação de rastreadores conhecidos** — catálogo com 42 entradas (publicidade,
  análise de uso, redes sociais, gravação de sessão e fingerprinting), cada uma com
  proprietário, categoria e risco; padrões específicos vencem os genéricos.
- **Análise de cookies de verdade** — primários e de terceiros (inclusive os gravados
  pelos domínios externos acionados), sessão e persistentes, flags `Secure`, `HttpOnly`,
  `SameSite`, caminho e validade em dias.
- **Monitoramento de requisições externas** — domínios de terceiros acionados pela
  página, tipo de recurso em pt-BR e quantidade de requisições.
- **Permissões monitoradas** — localização, câmera, microfone, notificações, área de
  transferência e armazenamento persistente, com atualização ao vivo quando uma decisão
  muda com a página aberta.
- **Pontuação transparente** — nota de 0 a 100 com pesos abertos, tetos por critério e
  explicação de cada desconto.
- **Relatórios por domínio** — histórico local (até 50, os mais recentes) com busca,
  exportação em JSON e exclusão individual ou total.
- **Badge no ícone** — a nota do domínio atual direto na barra de ferramentas.
- **Interface acessível** — abas ARIA com navegação por setas, foco visível, tema escuro
  automático, `prefers-reduced-motion` e rótulos para leitor de tela.

## Como a pontuação funciona

A nota começa em **100 pontos**. Cada critério desconta até um teto — nenhum sinal
sozinho derruba a nota inteira:

| Critério | Penalidade máxima | Regra |
| :--- | :---: | :--- |
| Rastreadores conhecidos | `−40 pts` | `−10` por risco alto, `−6` médio e `−3` baixo (um por domínio) |
| Análise de cookies | `−25 pts` | `−5` por cookie de terceiros e `−3` por persistente sem `Secure` |
| Requisições externas | `−20 pts` | `2,5 pts` por domínio externo acionado (arredondado para baixo) |
| Permissões | `−15 pts` | `−7` alta sensibilidade, `−4` média e `−2` baixa, quando já há decisão registrada |

Notas: **A** ≥ 85 · **B** ≥ 70 · **C** ≥ 55 · **D** ≥ 40 · **F** abaixo disso.

A fórmula está em [`src/core/scoring.ts`](src/core/scoring.ts) e é coberta por testes em
[`tests/scoring.test.ts`](tests/scoring.test.ts), incluindo tetos e fronteiras das notas.

## Novidades da 1.1.0

- **Domínios `com.br` auditados certo**: antes, `loja.exemplo.com.br` virava `com.br` e
  sinais de outros sites `*.com.br` escapavam da auditoria. Novo módulo de domínios com
  sufixos compostos (`com.br`, `co.uk`, `github.io`…).
- **Cookies de terceiros aparecem**: os domínios externos acionados também são
  consultados, não só a URL da página.
- **Service worker que não esquece**: a coleta sobrevive ao sono do worker MV3 via
  `chrome.storage.session`; escritas de relatórios passam por uma fila (sem corrida
  entre abas).
- **Apagar relatórios**, busca no histórico, teto de 50 relatórios e demonstração
  interativa sem instalar a extensão.
- Catálogo de rastreadores de 18 → 42 entradas; tema escuro; acessibilidade completa
  das abas; de 3 para 18 testes.

Detalhes no [CHANGELOG](CHANGELOG.md).

## Tecnologias

- **TypeScript** para tipagem das auditorias e regras de pontuação.
- **React 19** para a interface do popup e da demonstração.
- **WebExtensions API / Manifest V3** para monitorar abas, cookies, requisições e
  armazenamento local.
- **Vite** para o build da extensão e da demo.
- **Vitest** para os testes unitários.

## Estrutura do projeto

```text
privens/
├── assets/                          # GIF e prints da demonstração
├── demo.html                        # Página da demonstração interativa
├── docs/images/                     # Logo e capturas históricas
├── public/
│   ├── icons/                       # Ícones da extensão em SVG e PNG
│   └── manifest.json                # Manifesto WebExtensions (MV3)
├── src/
│   ├── background/
│   │   └── service-worker.ts        # Coleta, cookies, relatórios e badge
│   ├── content/
│   │   └── permissions-monitor.ts   # Auditoria da Permissions API
│   ├── core/
│   │   ├── domain.ts                # Domínio base e sufixos compostos
│   │   ├── reports.ts               # Poda, busca, ordenação e datas
│   │   ├── scoring.ts               # Motor transparente de pontuação
│   │   └── trackers.ts              # Catálogo de rastreadores
│   ├── demo/
│   │   ├── main.tsx                 # API chrome.* fingida para a demo
│   │   └── sample-reports.ts        # Três domínios fictícios
│   ├── popup/
│   │   ├── App.tsx                  # Interface React do popup
│   │   ├── PrivensLogo.tsx          # Marca vetorial do Privens
│   │   ├── main.tsx                 # Ponto de entrada do popup
│   │   └── styles.css               # Identidade visual (claro e escuro)
│   └── types/
│       └── privacy.ts               # Tipagens compartilhadas
├── tests/                           # Vitest: pontuação, domínios, relatórios
├── CHANGELOG.md
├── package.json
├── popup.html
├── tsconfig.json
└── vite.config.ts
```

## Executar localmente

### Pré-requisitos

- Node.js 20+ ou Bun
- Navegador baseado em Chromium: Chrome, Edge, Brave, Arc ou Opera

### Instalar, testar e compilar

```bash
npm install
npm run test
npm run build
```

O resultado será gerado na pasta `dist/` (extensão + `demo.html`).

### Carregar no navegador

1. Acesse `chrome://extensions`.
2. Ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Selecione a pasta `dist/` gerada pelo build.
5. Navegue em qualquer site e clique no ícone do Privens — a nota aparece no badge.

## Privacidade do próprio Privens

- Sem servidor, conta ou telemetria: os relatórios ficam em `chrome.storage.local` e a
  coleta em andamento em `chrome.storage.session` (some ao fechar o navegador).
- Exportar é ação sua; apagar também — um relatório ou todos, na aba Relatórios.
- As permissões pedidas (`tabs`, `cookies`, `webRequest`, `storage`, `<all_urls>`) são
  as necessárias para enxergar os sinais em qualquer site; nada disso sai da máquina.

## Limites honestos

- **Catálogo, não oráculo**: só rastreadores conhecidos são nomeados; um domínio externo
  fora do catálogo conta como requisição externa, sem dono nem categoria.
- **Sufixos compostos são uma lista curada**, não a Public Suffix List completa — um
  sufixo raro fora da lista pode agrupar sites vizinhos como "mesmo site".
- **Permissões**: a Permissions API não revela o pedido em si. "Concedida/negada" é o
  sinal de que o site já pediu em algum momento; um pedido ignorado (sem decisão) não
  aparece nem penaliza.
- **Cookies de terceiros** são consultados nos domínios externos acionados, com teto de
  25 domínios por auditoria; cookies de domínios que a página não acionou não entram.
- **Requisições** são as observadas do início do carregamento até a finalização do
  relatório; atividade muito tardia (timers longos, rolagem infinita) pode ficar fora.
- A auditoria é por domínio e guarda a visita mais recente de cada um (até 50 domínios).
- Verificação desta versão: 18 testes unitários + build de produção; a extensão em si
  não foi carregada num Chromium real nesta rodada (a interface foi exercitada pela
  demonstração, que usa o mesmo popup e o mesmo motor de nota).

## Licença

Distribuído sob a licença [MIT](LICENSE).
