<p align="center">
  <img src="docs/images/privens-logo.png" alt="Privens" width="640" />
</p>

<h1 align="center">Auditor de privacidade digital</h1>

<p align="center">
  <strong>Privacidade digital, sem letras miúdas.</strong><br />
  Uma extensão que transforma a atividade invisível dos sites em relatórios claros, locais e compreensíveis.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/Manifest-V3-2563EB?style=flat-square" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/Licen%C3%A7a-MIT-16845B?style=flat-square" alt="Licença MIT" />
</p>

---

## Por que o Privens existe?

Durante a navegação, scripts de publicidade, cookies de terceiros, conexões externas e pedidos de permissão acontecem sem que a pessoa consiga acompanhar. O Privens reúne esses sinais em uma interface amigável e explica o impacto de cada um deles.

Toda a auditoria acontece **localmente no navegador**. Nenhuma URL visitada, cookie ou relatório é enviado para servidores externos.

## Interface

<p align="center">
  <img src="docs/images/privens-home.png" alt="Página de apresentação e demonstração interativa do Privens" width="100%" />
</p>

A demonstração permite alternar entre três domínios com níveis diferentes de privacidade e explorar todas as áreas do relatório.

### Pontuação transparente

A nota começa em **100 pontos** e apresenta conceitos de **A a F**. Cada penalidade é visível, limitada e acompanhada de uma explicação.

<p align="center">
  <img src="docs/images/popup-resumo.png" alt="Resumo com pontuação de privacidade e critérios transparentes" width="430" />
</p>

### Rastreadores, cookies e relatórios

| Rastreadores conhecidos | Análise de cookies |
| :---: | :---: |
| <img src="docs/images/popup-rastreadores.png" alt="Lista de rastreadores conhecidos" width="380" /> | <img src="docs/images/popup-cookies.png" alt="Detalhes de cookies e suas proteções" width="380" /> |

| Relatórios por domínio |
| :---: |
| <img src="docs/images/popup-relatorios.png" alt="Histórico de relatórios por domínio" width="430" /> |

## Funcionalidades

- **Identificação de rastreadores conhecidos** — publicidade, análise de uso, redes sociais, gravação de sessão e fingerprinting, com proprietário, categoria e risco.
- **Análise de cookies** — distinção entre primários e de terceiros, sessão e persistentes, além das flags `Secure`, `HttpOnly` e `SameSite`.
- **Monitoramento de requisições externas** — domínios de terceiros acionados pela página, tipo de recurso e quantidade de requisições.
- **Identificação de permissões solicitadas** — localização, câmera, microfone, notificações, área de transferência e armazenamento persistente.
- **Pontuação de privacidade transparente** — nota de 0 a 100 com pesos abertos e explicação por critério.
- **Relatórios por domínio** — histórico local em `chrome.storage.local` e exportação de cada relatório em JSON.
- **Interface acessível e responsiva** — navegação por abas, indicadores visuais, estados vazios e leitura confortável.

## Como a pontuação funciona

| Critério | Penalidade máxima | Regra |
| :--- | :---: | :--- |
| Rastreadores conhecidos | `−40 pts` | `−10` por risco alto, `−6` médio e `−3` baixo |
| Análise de cookies | `−25 pts` | `−5` por cookie de terceiros e `−3` por persistente sem `Secure` |
| Requisições externas | `−20 pts` | `2,5 pts` por domínio externo acionado |
| Permissões solicitadas | `−15 pts` | `−7` para alta sensibilidade, `−4` média e `−2` baixa |

A fórmula está em [`src/core/scoring.ts`](src/core/scoring.ts), e as regras principais são cobertas por testes em [`tests/scoring.test.ts`](tests/scoring.test.ts).

## Tecnologias

- **TypeScript** para tipagem das auditorias e regras de pontuação.
- **React** para a interface do popup.
- **WebExtensions API / Manifest V3** para monitorar abas, cookies, requisições e armazenamento local.
- **Vite** para o build da extensão.
- **Vitest** para os testes unitários.

## Estrutura do projeto

```text
privens/
├── docs/images/                     # Logo e capturas da interface
├── public/
│   ├── icons/                       # Ícones da extensão em SVG e PNG
│   └── manifest.json                # Manifesto WebExtensions (MV3)
├── src/
│   ├── background/
│   │   └── service-worker.ts        # Requisições, cookies e relatórios
│   ├── content/
│   │   └── permissions-monitor.ts   # Auditoria da Permissions API
│   ├── core/
│   │   ├── scoring.ts               # Motor transparente de pontuação
│   │   └── trackers.ts              # Catálogo de rastreadores
│   ├── popup/
│   │   ├── App.tsx                  # Interface React do popup
│   │   ├── PrivensLogo.tsx          # Marca vetorial do Privens
│   │   ├── main.tsx                 # Ponto de entrada do popup
│   │   └── styles.css               # Design system da extensão
│   └── types/
│       └── privacy.ts               # Tipagens compartilhadas
├── tests/
│   └── scoring.test.ts              # Testes da pontuação e detecção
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

O resultado será gerado na pasta `dist/`.

### Carregar no navegador

1. Acesse `chrome://extensions`.
2. Ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Selecione a pasta `dist/` gerada pelo build.

## Privacidade do próprio Privens

O Privens não possui servidor de coleta, conta de usuário ou telemetria de navegação. Os relatórios ficam no armazenamento local da extensão e podem ser exportados somente por ação da pessoa usuária.

## Licença

Distribuído sob a licença [MIT](LICENSE).
