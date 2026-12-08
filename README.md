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
| `/c/[token]` | Link pessoal do clube: valida o token, grava cookie httpOnly e leva para `/clube` |
| `/clube` | Clube dos confirmados: membros por edição, foto, bio e "Chamar no WhatsApp" (só de quem liberou) |
| `/clube/perfil` | Foto, bio, opt-in de contato e o próprio link |
| `/equipe` | Painel: comparecimento por edição, quem mais convidou, recorrentes |
| `/equipe/[n]` | Convidados da edição *n* (status, equipe × convidado, quem convidou) |
| `/equipe/[n]/checkin` | Portaria: busca, botão "Chegou", contador ao vivo, adicionar na hora |
| `/equipe/[n]/custos` | Custos e entrada de patrocínio |
| `/equipe/[n]/exportar` | Texto pronto para WhatsApp e CSV |

## Configurar do zero

1. **Supabase**: crie o projeto (região São Paulo). No **SQL Editor**, rode em ordem:
   - `supabase/migrations/20261207000001_init.sql`
   - `supabase/migrations/20261207000002_seed_edicao_03.sql`
   - `supabase/migrations/20261207000003_clube.sql` (clube: token, perfil, bucket `avatars`)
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

## Clube (acesso sem login)

- Cada pessoa tem um `access_token` aleatório (192 bits). O link `/c/<token>` grava um cookie httpOnly (`sq_clube`, 400 dias) e a pessoa entra direto, sem senha nem e-mail.
- Na confirmação, o link aparece **só para quem é novo** (ou já está com o cookie dessa mesma pessoa). Quem confirma de novo com um WhatsApp que já existe não vê o link: senão bastaria digitar o número de alguém para entrar como ela. Nesse caso, a equipe manda o link em `/equipe/[n]` → convidado → "Link do clube" (copiar, mandar no WhatsApp da pessoa ou gerar um novo, que invalida o antigo).
- Só o servidor fala com o banco no clube (funções `club_*`, liberadas apenas para `service_role`). WhatsApp e Instagram só saem de `club_members` quando a pessoa marcou `share_contact` (data do opt-in em `share_contact_at`).
- Fotos: o celular reduz a imagem, o servidor recorta em 512×512 WebP (sem EXIF) e guarda no bucket **privado** `avatars`; a página usa URLs assinadas de 1 hora.
