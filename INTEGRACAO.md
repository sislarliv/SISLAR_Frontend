# Integração do front SISLAR com a API

O front deixou de usar dados simulados nos módulos do **Grupo 2** e no **login**, e agora lê e grava na API real (`https://api-sislar.onrender.com`).

## Como rodar

```bash
pnpm install            # ou npm install
cp .env.example .env    # VITE_API_URL=https://api-sislar.onrender.com
pnpm dev
```

`.env.production` já vem com a URL de produção, então `pnpm build` gera o site apontando para a API publicada.

Para logar, use um usuário que existe no banco da API. A primeira conexão do dia pode levar até 1 minuto, porque o plano gratuito do Render "dorme".

## O que mudou na arquitetura

| Arquivo | Papel |
|---|---|
| `src/lib/api.ts` | Cliente HTTP único: base em `VITE_API_URL`, token JWT, timeout de 70 s, erro 401 → sessão expirada, mensagens de erro da API |
| `src/services/bootstrap.ts` | Antes de montar o app, busca o usuário logado (`/api/auth/eu`), os profissionais (`/api/funcionarios`) e os moradores (`/api/idosos`, todas as páginas) |
| `src/services/supply.ts` | Chamadas e *adapters* da Farmácia, do Estoque e da Temperatura (formato da API → tipos das telas) |
| `src/state/store.tsx` | `useSupplyLoad('farmacia' \| 'estoque' \| 'temperatura')` carrega o módulo da API, com estados carregando, pronto e erro |
| `src/state/supply.tsx` | Todas as ações gravam na API e depois recarregam o módulo. As regras de negócio (saldo, validade, faixa de temperatura) ficam na API |
| `src/state/session.tsx` | Login real (`POST /api/auth/login`). As permissões vêm da API |
| `src/data/staff.ts`, `src/data/patients.ts` | Viraram diretórios preenchidos pela API (sem dados fictícios) |
| `src/data/supply.ts` | **Removido** (era o mock do Grupo 2) |

## Grupo 2: cenários do dia a dia → endpoint

| Cenário | Endpoint | Situação |
|---|---|---|
| Cadastrar medicamento | `POST /api/farmacia/medicamentos` | ✅ |
| Entrada de lote de medicamento | `POST /api/farmacia/medicamentos/:id/lotes` | ✅ |
| Consultar estoque de medicamentos (lotes, validade, mínimo) | `GET /api/farmacia/medicamentos` | ✅ |
| Prescrever / suspender / encerrar | `POST /api/farmacia/prescricoes`, `PATCH /api/farmacia/prescricoes/:id` | ✅ |
| Editar dose, horários ou período da prescrição | — | ❌ sem rota na API |
| Registrar administração de dose | `POST /api/farmacia/administracoes` | ✅ |
| Dispensar para morador (FEFO) | `POST /api/farmacia/dispensacoes` (uma chamada por lote) | ✅ |
| Cadastrar item do almoxarifado | `POST /api/estoque/itens` | ✅ |
| Entrada / saída / descarte | `POST /api/estoque/movimentacoes` | ✅ |
| Ajuste e inventário | `POST /api/estoque/inventarios` (a API gera os ajustes) | ✅ |
| Histórico de movimentações | `GET /api/estoque/movimentacoes` (últimas 200) | ✅ |
| Alertas de mínimo e de validade | Calculados com o saldo e a validade reais vindos da API | ✅ |
| Cadastrar equipamento e sensor | `POST /api/temperatura/equipamentos`, `.../:id/sensores` | ✅ |
| Registrar leitura de temperatura | `POST /api/temperatura/leituras` (a API decide se está fora da faixa) | ✅ |
| Histórico e gráfico por equipamento | `GET /api/temperatura/equipamentos/:id` (últimas 50 leituras) | ⚠️ sem filtro por período na API |
| Reconhecer / tratar / resolver alerta | `POST /api/temperatura/alertas/:id/{reconhecer,acoes,resolver}` | ✅ |
| Importar planilha (estoque / temperatura) | Cada linha vira um `POST` | ✅ |
| Editar ou inativar item, equipamento ou sensor | — | ❌ sem rota na API (botões bloqueados com aviso) |
| Solicitação de compra (Reposição) | — | ❌ sem rota na API (só a sugestão, calculada com dados reais) |

## Alteração proposta na API (enviada como patch separado)

`GET /api/estoque/itens` passa a devolver `lotes` e `localNome`. Sem isso, o front não consegue movimentar itens que não são medicamento, porque a movimentação exige o `loteId`.

## Lacunas da API (sugestões para o grupo da API)

1. `PATCH` para produto, equipamento e sensor (editar e ativar/inativar).
2. `PATCH /api/farmacia/prescricoes/:id` para atualizar os detalhes de uma prescrição, além do status.
3. Recurso de solicitações de compra (`/api/estoque/solicitacoes`).
4. `GET /api/estoque/inventarios` (hoje o histórico de inventários só existe na sessão).
5. Devolver o responsável nas listas de movimentações, dispensações, administrações e prescrições (hoje as telas mostram "Profissional não identificado").
6. Leituras de temperatura com filtro por período (`?from=&to=`).
7. Campo de conferente (dupla checagem de controlados). Hoje o front grava "Conferido por …" na observação.
8. `GET /api/funcionarios` exige `modulo.funcionarios`, que os perfis Farmácia, Enfermagem e Estoque não têm. Sem isso, a lista de conferentes de controlados fica vazia para eles. Sugestão: uma rota de leitura do diretório da equipe liberada para usuários autenticados.

## Ainda com dados simulados (próximas etapas, com rota na API)

| Mock (`src/data/…`) | Rota existente na API |
|---|---|
| `seed.ts` (evoluções, sinais vitais, ocorrências, documentos, planos) | `/api/prontuarios/:patientId/...` |
| `pae.ts` | `/api/pae` |
| `pop.ts` | `/api/pop` |
| `elders.ts` (acomodações) | `/api/idosos`, `/api/quartos` |
| `visits.ts` | `/api/visitas` |
| `emergencies.ts` | `/api/emergencias` |
| `reports.ts`, `modules.ts`, `events.ts` | `/api/relatorios/*`, `/api/modulos` |

## Verificação do Grupo 3

As telas do Grupo 3 usam `/api/agendamentos` e os demais contratos publicados em `/api/openapi.json`. Prepare uma API local com a carga de demonstração em um PostgreSQL descartável, conforme `docs/integracao-frontend-grupo3.md` no repositório da API. Configure `VITE_API_URL=http://localhost:3333` antes de iniciar o Vite.

Na raiz do frontend, execute `npm.cmd test`, `npx.cmd tsc --noEmit` e `npm.cmd run build`. Para verificar os fluxos no navegador, instale o Playwright em um diretório de teste. Defina `SISLAR_PLAYWRIGHT` com o caminho absoluto do `node_modules/playwright/index.mjs` dessa instalação e `SISLAR_TEST_PASSWORD` com a senha da carga local. O comando é `node scripts/verificar-integracao.mjs`. Use `SISLAR_BROWSER_CHANNEL=msedge` para usar o Edge instalado ou instale o Chromium do Playwright. As URLs locais padrão são `http://127.0.0.1:8443` e `http://localhost:3333`.

Ative os jobs da API com `JOBS_ENABLED=true` para verificar a entrega na caixa de notificações. A política adicional de visualização por idoso ainda depende de `podeVerIdoso()` no servidor. Os formulários buscam idosos ativos pelo cadastro e a API do Grupo 3 ainda considera ativo todo idoso encontrado pela sua porta interna.

## Produção

- **Navegação direta no Render:** o frontend usa React Router com URLs sem `#`. O serviço estático precisa reescrever caminhos como `/agenda` para `/index.html`; essa regra está definida em `render.yaml`. Se o serviço atual foi criado diretamente pelo Dashboard (e não é gerenciado por Blueprint), adicione em **Redirects/Rewrites** a regra `/*` → `/index.html` com ação **Rewrite** e faça um novo deploy. Sem isso, abrir ou atualizar uma rota interna pode retornar 404 antes de o app carregar.
- **Banco fora do ar:** em 30/11/2026, `GET /api/health` respondia 500 (o `SELECT 1` no banco falha). Quem tem acesso ao Render precisa conferir a `DATABASE_URL`. O Postgres gratuito do Render expira depois de 30 dias. Sem o banco, nem o login funciona.
- **CORS:** a API aceita qualquer origem por padrão (`CORS_ORIGIN=*`). Se restringirem, incluam o domínio onde o front for publicado.
