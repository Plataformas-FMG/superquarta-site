# Super Quarta · contexto do projeto (estado em 08/12/2026)

> Documento para dar contexto a outro assistente. Não contém senhas nem chaves: elas ficam só nas variáveis de ambiente da Vercel e no `.env.local`.

## 1. O que é

**Super Quarta** é o evento mensal de networking do **Floripa Mil Grau (FMG)**, em Florianópolis: lideranças e decisores da região, almoço, open bar, palestra rápida e DJ, sem formalidade. Acontece na segunda quarta-feira do mês.

- Edição atual: **#03 "Edição de Verão"**, quarta 09/12/2026 a partir das 11h, Mansão Mirante da Lagoa.
- Patrocínio: Grupo Emanoel (R$ 5.000). Apoio: Trattoria Carbone (almoço) e Humma Eventos.
- Palestrante: Eduardo Koerich ("Eleito Manezinho do Ano no Melhores do Ano VR Multimarcas 2026").
- Edições #01 e #02 já aconteceram; o histórico foi importado para o banco.

O site substitui o Google Forms como porta de entrada: o convidado confirma presença, e a equipe gerencia lista, check-in na portaria e custos.

**Endereço:** https://superquarta.floripamilgrau.com (também responde em superquarta-site.vercel.app)
**Repositório:** github.com/Plataformas-FMG/superquarta-site (branch `main`)

## 2. Stack

- **Next.js 16.5** (App Router), **React 19**, **TypeScript**, **Tailwind CSS 4**.
  - Atenção: no Next 16 o middleware se chama `proxy.ts`; `params`/`searchParams` são Promises; documentação local em `node_modules/next/dist/docs/`.
- **Supabase** (Postgres + Auth + Realtime), região São Paulo. Migrações em `supabase/migrations/`.
- **Vercel** (deploy automático a cada push na `main`).
- **Google Apps Script** nas planilhas para sincronizar com o site.
- Domínio `floripamilgrau.com` no **Squarespace** (e-mail no Google Workspace); o subdomínio `superquarta` aponta para a Vercel via CNAME.

## 3. Regras de produto e decisões já tomadas

- Quem confirma pelo formulário entra direto como **confirmado** (sem aprovação manual).
- Lista pública mostra **só nome e empresa**, e **só depois que a pessoa confirma** (cookie no navegador). Telefone e Instagram nunca aparecem publicamente (LGPD).
- Equipe interna não aparece na lista pública.
- "Quem te convidou?" é uma lista fixa (Clen, Calvin, Pedro, Júlia, Rafaela, Natália, Cibeli, Deividy, Grupo Emanoel, Floripa Mil Grau) + "Outra pessoa" com campo livre. Link `?convite=Nome` já preenche.
- Texto sempre em **"você/seu"** (nunca "tu/teu"); não usar "Ilha" no texto.
- Botão de WhatsApp da organização (Pedro) no canto superior.
- Anti-spam no formulário: campo isca escondido + tempo mínimo de preenchimento medido no navegador + limite por IP. Robô recebe "sucesso" falso e nada é gravado.
- Convidado **não faz login**. Só a equipe faz login.
- "Pix da raça" (registro de contribuições) ficou fora do escopo.

## 4. Visual (design system)

Inspirado no site da iCapital: céu azul em degradê no topo, corpo claro e arejado.

- Fontes: **Poppins** (texto) + **Playfair Display itálico** como palavra de destaque (classe `.accent-serif`), ex.: "Se você não for, só você não *vai*".
- Cores (tokens em `src/app/globals.css`): `sky-950 #0b1f45`, `sky-700 #2457a6`, `accent #1d8fe8`, `accent-light #8fd0ff`, `paper #f6f8fb`, `ink #10244a`, `ink-soft #55678a`, `line #dbe4f0`.
- Botões em pílula (rounded-full), com círculo da seta; botões de vidro (`.glass`) sobre o céu.
- Cards brancos `rounded-[28px]` com borda `line` e sombra suave; rótulos pequenos em caixa alta espaçada (eyebrow).
- O painel da equipe usa o mesmo sistema, versão clara.

## 5. Páginas e funcionalidades

**Público**
- `/` → página da edição atual (hero com data, Maps/Waze, patrocinador; sobre; programação; palestrante; como chegar; patrocínio/apoio; formulário de confirmação).
- `/edicoes/[slug]` → página de uma edição (slug da #03: `03-verao`).
- `/edicoes/[slug]/confirmado` → tela pós-confirmação: adicionar ao calendário (`.ics`), compartilhar no WhatsApp, lista de confirmados.
- Imagem de compartilhamento gerada em `/opengraph-image`.

**Equipe** (`/equipe`, login por e-mail + senha ou código; só e-mails cadastrados na tabela `staff`)
- **Dashboard**: seletor de edição no canto superior direito (inclui "Todas as edições"); números (confirmados, aguardando, presentes, custo previsto); comparecimento por edição; ranking de quem mais convidou; pessoas recorrentes.
- **Convidados**: busca, filtros por status, filtro "quem convidou", mudar status/tipo, adicionar manualmente.
- **Check-in** (portaria, em tempo real entre celulares): botão "Chegou", contador, "Não tá na lista? Liberar entrada" (exige quem convidou e quem autorizou), "Zerar check-ins" com confirmação digitando "zerar".
- **Custos**: espelho da planilha financeira (somente leitura na prática), valores pagos, patrocínio, saldo.
- **Exportar**: texto da lista pronto para WhatsApp e CSV.

## 6. Banco de dados (Supabase)

Tabelas principais:
- `editions` — número, slug, título, datas, local, programação (jsonb), palestrante, status (`rascunho`/`publicada`/`encerrada`), `rsvp_open`.
- `people` — uma pessoa por WhatsApp (`phone_e164`), nome, empresa, cargo, Instagram, e-mail, consentimento.
- `rsvps` — pessoa × edição: `status` (confirmado/aguardando/nao_vai), `kind` (convidado/equipe), `invited_by`, `authorized_by`, `source` (site/google_form/import/portaria/manual), `checked_in_at`.
- `sponsors` — patrocinadores/apoiadores por edição (logo, cota, valor).
- `costs` — itens de custo por edição (qtd, unitário, total calculado, status a_cotar/confirmado/pago/cancelado, valor pago, observação).
- `staff` — e-mails da equipe com acesso ao painel.
- `rate_limits` — controle anti-spam.
- Views: `public_confirmed`, `public_sponsors` (públicas), `edition_stats`, `recurring_people` (equipe).
- Função `submit_rsvp(...)` (security definer) centraliza a criação de pessoa + confirmação e evita duplicar pessoa pelo telefone.
- Segurança: RLS em tudo; público só lê o que as views expõem; equipe validada por `is_staff()`.

Dados atuais: #01 (14 confirmados, todos presentes), #02 (48, 36 presentes), #03 (~37 confirmados + equipe), 35 itens de custo da #03.

## 7. Integrações com planilhas Google

Senha compartilhada `GOOGLE_INTEGRATION_SECRET` (Vercel + propriedade `SECRET` dos scripts). Detalhes em `docs/GOOGLE-SHEETS.md`.

| Planilha | Sentido | Como |
|---|---|---|
| Confirmados (respostas do Google Forms) | Forms → site | gatilho `onFormSubmit` chama `POST /api/integrations/google-forms` |
| Confirmados | site → planilha | gatilho de tempo (5 min) `puxarConfirmacoesDoSite` chama `GET /api/integrations/rsvps` e adiciona as linhas novas (coluna ORIGEM) |
| Financeiro (aba Custos) | planilha → site | gatilho de tempo (5 min) + menu "Super Quarta" rodam `enviarCustos`, que chama `POST /api/integrations/costs` e substitui os custos da edição |

- A planilha financeira é a **fonte da verdade** do orçamento; editar custo no painel é sobrescrito.
- Quem configurou é editor (não dono) da planilha de confirmados, por isso o modelo "a planilha busca no site" em vez de publicar o script como app da web.
- A cada edição nova: trocar `EDITION_NUMBER` nos dois scripts.

## 8. Variáveis de ambiente (nomes, sem valores)

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL` (= https://superquarta.floripamilgrau.com, tipo Config), `GOOGLE_INTEGRATION_SECRET`, `GOOGLE_SHEETS_WEBHOOK_URL` (não usada no modelo atual), `RATE_LIMIT_SALT`.

## 9. Organização do código

```
src/app/                      rotas (página pública, /edicoes, /equipe, /api/integrations/*)
src/app/actions/rsvp.ts       server action do formulário (validação, anti-spam, cookie)
src/components/edition-page.tsx   landing da edição
src/components/rsvp-form.tsx      formulário de confirmação
src/components/staff/*            componentes do painel (lista, check-in, custos, seletor)
src/lib/site.ts               contatos, lista de quem convida, equipe, link da planilha
src/lib/staff.ts              helpers do painel (exige login de equipe)
src/lib/types.ts              tipos compartilhados
supabase/migrations/          schema do banco
integrations/*.gs             scripts das planilhas
scripts/                      importação de histórico e preparo de imagens
```

## 10. Em andamento / próximos passos

- **Clube dos confirmados** (branch `clube`, ainda **não aplicado** em produção): cada pessoa ganha um link pessoal `/c/<token>` sem login, perfil com foto e bio, e troca de contato só com opt-in (LGPD). A migração do clube não deve ser aplicada sem decisão explícita.
- Ativar verificação em duas etapas na conta da Vercel.
- Confirmar o número de WhatsApp do Pedro usado no botão da organização.
- Cadastrar mais e-mails da equipe na tabela `staff`.

## 11. Como a equipe trabalha com o assistente

- Responder sempre em **português**, linguagem simples (a equipe não é técnica).
- Alterações no banco são aplicadas direto no Supabase via MCP; o push para o GitHub é feito pelo próprio usuário (`git push` na pasta do projeto).
- Nunca pedir chaves/senhas no chat; o usuário cola nas configurações (Vercel, Apps Script).
- Não subir para o Git: `.env*`, `/data/`, CSVs e relatórios de importação (contêm dados pessoais).
