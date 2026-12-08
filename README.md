# Super Quarta · site oficial

Evento mensal de negócios e networking do Floripa Mil Grau, que acontece toda segunda quarta-feira do mês.

Stack: Next.js 16 (App Router) + TypeScript + Tailwind 4 · Supabase (Postgres, Auth, Realtime) · Vercel.

## Rotas

| Rota | O que é |
|---|---|
| `/` | Próxima edição: hero, programação, palestrante, local, patrocinadores, confirmados e formulário |
| `/?convite=Nome` | Mesmo que `/`, já preenche "Quem te convidou?" (link para cada anfitrião divulgar) |
| `/edicoes`, `/edicoes/[slug]` | Histórico de edições |
| `/edicoes/[slug]/confirmado` | Tela de sucesso (Google Agenda, .ics, compartilhar no WhatsApp) |
| `/equipe` | Painel: comparecimento por edição, quem mais convidou, recorrentes |
| `/equipe/[n]` | Convidados da edição *n* (status, equipe × convidado, quem convidou) |
| `/equipe/[n]/checkin` | Portaria: busca, botão "Chegou", contador ao vivo, adicionar na hora |
| `/equipe/[n]/custos` | Custos e entrada de patrocínio |
| `/equipe/[n]/exportar` | Texto pronto para WhatsApp e CSV |

## Configurar do zero

1. **Supabase**: crie o projeto (região São Paulo). No **SQL Editor**, rode em ordem:
   - `supabase/migrations/20261207000001_init.sql`
   - `supabase/migrations/20261207000002_seed_edicao_03.sql`
   - `insert into public.staff (email, name) values ('email@da.equipe', 'Nome');` (um por pessoa da equipe)
2. **Auth → URL Configuration**: Site URL = domínio do site; Redirect URLs = `https://SEU-DOMINIO/auth/confirm`.
3. **Auth → Email Templates → Magic Link**: troque o corpo por:
   ```html
   <h2>Entrar na área da equipe da Super Quarta</h2>
   <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/equipe">Entrar</a></p>
   <p>Ou digite o código: <strong>{{ .Token }}</strong></p>
   ```
   Assim o link funciona mesmo se abrir em outro aparelho, e o código serve de alternativa.
4. **Variáveis**: copie `.env.example` para `.env.local` e preencha.
5. `npm install && npm run dev`

> Sem `NEXT_PUBLIC_SUPABASE_URL` em desenvolvimento, o site mostra **dados fictícios** só para visualizar o layout.

## Importar o Google Forms

```bash
npx tsx scripts/import-forms.ts "data/respostas.csv" --edition 3 --dry-run   # simula
npx tsx scripts/import-forms.ts "data/respostas.csv" --edition 3             # grava
```

A pasta `data/` e os `*.csv` ficam fora do git (dados pessoais).

## Integração com a planilha

Veja [docs/GOOGLE-SHEETS.md](docs/GOOGLE-SHEETS.md).

## Nova edição

No Supabase (Table Editor → `editions`): duplique a linha da edição anterior, troque `number`, `slug`, datas, local e programação e deixe `status = publicada`. A home mostra automaticamente a próxima edição publicada. Depois, cadastre os patrocinadores em `sponsors`.

## Segurança e LGPD

- RLS em todas as tabelas. O público lê só `editions` publicadas e as views `public_confirmed` (nome + empresa) e `public_sponsors` (sem valores).
- Ninguém de fora escreve direto no banco: o formulário passa pelo servidor (honeypot, tempo mínimo e limite de 5 envios por IP a cada 10 minutos) e chama a função `submit_rsvp`.
- Telefone e Instagram só aparecem para a equipe logada (`staff`).
- A pessoa é única pelo WhatsApp normalizado (+55…), o que evita duplicatas entre edições.
