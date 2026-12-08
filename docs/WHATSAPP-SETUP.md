# WhatsApp da Super Quarta · configuração

As senhas estão no arquivo `senhas-whatsapp-superquarta.txt`, na sua Área de Trabalho. Nunca cole nenhuma delas em chat.

## Parte 1 · Subir a Evolution API no Railway (~15 min)

Custo: cerca de US$ 5 por mês, no plano Hobby do Railway.

1. Entre em **railway.com**, faça login com o GitHub e assine o plano **Hobby**.
2. Clique em **New Project → Deploy PostgreSQL**. Isso cria o banco da Evolution, separado do banco do site.
3. No mesmo projeto, clique em **+ Create** (ou **New**) → **Docker Image** e escreva `evoapicloud/evolution-api:latest`. Confirme.
4. Clique no serviço novo da Evolution → **Variables → Raw Editor** e cole o bloco abaixo, trocando `COLE_A_CHAVE_1` pela senha 1 do arquivo:

   ```
   SERVER_URL=https://${{RAILWAY_PUBLIC_DOMAIN}}
   SERVER_PORT=8080
   AUTHENTICATION_API_KEY=COLE_A_CHAVE_1
   DATABASE_PROVIDER=postgresql
   DATABASE_CONNECTION_URI=${{Postgres.DATABASE_URL}}
   DATABASE_CONNECTION_CLIENT_NAME=evolution
   DATABASE_SAVE_DATA_INSTANCE=true
   DATABASE_SAVE_DATA_NEW_MESSAGE=false
   CACHE_REDIS_ENABLED=false
   CACHE_LOCAL_ENABLED=true
   LANGUAGE=pt-BR
   DEL_INSTANCE=false
   CONFIG_SESSION_PHONE_CLIENT=Super Quarta
   CONFIG_SESSION_PHONE_NAME=Chrome
   ```

   Clique em **Update Variables** e depois em **Deploy**.
5. Em **Settings → Networking → Generate Domain**, coloque a porta **8080**. O Railway vai gerar um endereço tipo `evolution-api-production-xxxx.up.railway.app`. Guarde esse endereço.
6. Espere o deploy ficar verde (1 a 3 min) e abra `https://SEU-ENDERECO/manager`.
7. No Manager, faça login com a **senha 1** (chave da Evolution).
8. **Create Instance**:
   - Name: `superquarta`
   - Channel: **Baileys**
   - Token: deixe vazio
9. Abra a instância e clique em **Get QR Code**.
10. No **celular do chip da Super Quarta**, abra WhatsApp (de preferência o **WhatsApp Business**) → **Aparelhos conectados → Conectar um aparelho** e escaneie o QR.
11. O status deve mudar para **Connected / open**.

Quando chegar no passo 11, me avise **com o endereço do Railway** (o endereço pode mandar, não é senha).

## Parte 2 · Variáveis na Vercel

**Settings → Environment Variables**. As senhas vão como tipo **Secret**:

| Nome | Valor |
|---|---|
| `EVOLUTION_API_URL` | `https://SEU-ENDERECO.up.railway.app` (sem barra no final) |
| `EVOLUTION_API_KEY` | senha 1 do arquivo |
| `EVOLUTION_INSTANCE` | `superquarta` |
| `EVOLUTION_WEBHOOK_SECRET` | senha 2 do arquivo |
| `CRON_SECRET` | senha 3 do arquivo |
| `ANTHROPIC_API_KEY` | crie em **console.anthropic.com → API Keys → Create Key** (a conta precisa ter crédito) |

Depois de salvar, faça o **Redeploy**.

## Parte 3 · Relógio, webhook e primeiro teste

1. **Relógio (Supabase):** abra o projeto no Supabase → **SQL Editor → New query**, cole a linha abaixo trocando `COLE_A_SENHA_3` pela **senha 3** do arquivo e clique em **Run**:

   ```sql
   select vault.create_secret('COLE_A_SENHA_3', 'whatsapp_cron_secret');
   ```

   Me avise "foi" que eu ligo o relógio (a migração `20261208000004_whatsapp_cron.sql`). Ele chama o site a cada minuto.
2. **Painel:** entre em https://superquarta.floripamilgrau.com/equipe/whatsapp (ícone do WhatsApp no topo do painel).
3. Aba **Conexão**:
   - clique em **Atualizar**: deve aparecer **Conectado**;
   - clique em **Configurar webhook**: deve aparecer "Webhook configurado ✔";
   - escolha o **Grupo oficial** (e, se quiser, o **Grupo da equipe**).
4. Aba **Mensagens** → **Confirmação** → **Enviar teste** para você. A mensagem chega no seu WhatsApp com "🧪 [teste]".
5. Para ligar de verdade, ainda em **modo teste**:
   - ligue **Envios automáticos**;
   - ative os templates que quiser;
   - faça uma inscrição de teste no site com o número da equipe e veja a confirmação chegar.
6. Quando estiver tudo certo, desligue o **Modo teste**.

### Comandos no WhatsApp (mande para o número do bot, do celular da equipe)

| Comando | O que faz |
|---|---|
| `aprovar ABC12` | Confirma o pedido. A pessoa recebe a confirmação. |
| `recusar ABC12` | Recusa com uma mensagem educada. |
| `pendentes` | Lista os pedidos abertos. |
| `pausar bot` / `voltar bot` | Para e volta o bot. |
| `resumo do grupo` | Resumo das últimas 24 h do grupo oficial. |

Quem manda **SAIR** para o número para de receber as mensagens automáticas.

### Para mudar as respostas do bot

- O FAQ fica em `src/lib/whatsapp/faq.md`.
- As regras do bot ficam em `src/lib/whatsapp/prompt.ts`.
- Depois de editar, faça um novo deploy.
