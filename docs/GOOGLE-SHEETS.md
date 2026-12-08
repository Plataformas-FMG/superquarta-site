# Integração com a planilha do Google Forms

O banco (Supabase) é a fonte da verdade. A planilha vira um espelho, nos dois sentidos:

- **Google Forms → site**: quem ainda preencher o formulário antigo entra direto na lista do site.
- **Site → planilha**: quem confirmar pelo site ganha uma linha na planilha de respostas, com `ORIGEM = site`.

## 1. Gerar o segredo

Crie um texto aleatório e longo (40+ caracteres). Ele vai em **dois lugares**:

- Vercel → Settings → Environment Variables: `GOOGLE_INTEGRATION_SECRET`
- Apps Script → Propriedades do script: `SECRET`

## 2. Colar o script

1. Abra a planilha de respostas do formulário → **Extensões → Apps Script**.
2. Apague o conteúdo e cole `integrations/google-apps-script.gs`.
3. ⚙️ **Configurações do projeto → Propriedades do script** → adicione:

| Propriedade | Valor |
|---|---|
| `SITE_URL` | `https://superquarta.com.br` (ou a URL da Vercel) |
| `SECRET` | o mesmo segredo do passo 1 |
| `EDITION_NUMBER` | `3` (troque a cada edição) |
| `SHEET_NAME` | `Respostas ao formulário 1` |

## 3. Gatilho do formulário (Forms → site)

**Acionadores (relógio) → Adicionar acionador**:

- Função: `onFormSubmit`
- Origem do evento: *Da planilha*
- Tipo: *Ao enviar o formulário*

Autorize com a conta dona da planilha.

## 4. Publicar o web app (site → planilha)

**Implantar → Nova implantação → Tipo: App da Web**:

- Executar como: *Eu*
- Quem pode acessar: *Qualquer pessoa*

O "qualquer pessoa" é seguro: sem o `SECRET` o script recusa. Copie a URL `https://script.google.com/macros/s/.../exec`
e coloque na Vercel como `GOOGLE_SHEETS_WEBHOOK_URL`.

## 4b. Alternativa sem publicar (quem é só editor da planilha)

Se a implantação der "Você não tem permissão", pule o passo 4 e use um gatilho de tempo:
**Acionadores → Adicionar acionador** → função `puxarConfirmacoesDoSite`, *Baseado no tempo*,
*Contador de minutos*, *A cada 5 minutos*. A planilha busca no site quem confirmou depois da
última busca. Não precisa de `GOOGLE_SHEETS_WEBHOOK_URL` na Vercel. Use isto **ou** o passo 4, nunca os dois.

## Teste

1. Confirme presença pelo site e confira se apareceu uma linha nova na planilha.
2. Responda o Google Forms e confira se o nome apareceu em "Quem já confirmou" (pode levar até 1 min).

As duplicatas são resolvidas pelo WhatsApp: se a mesma pessoa confirmar pelos dois caminhos, ela continua uma pessoa só no banco.

---

# Parte 2 · Planilha financeira → aba Custos do painel

A planilha "Financeiro" é a fonte da verdade do orçamento. O script lê a aba **Custos**
(Categoria, Item, Fornecedor, Qtd, Valor unitário, Total, Já pago, Status, Observação)
e o site substitui os custos da edição.

1. Planilha Financeiro → **Extensões → Apps Script** → cole `integrations/financeiro-apps-script.gs`.
2. **Configurações do projeto → Propriedades do script**: `SITE_URL`, `SECRET` (o mesmo da parte 1), `EDITION_NUMBER` = `3`.
3. Rode `enviarCustos` uma vez pelo editor para autorizar.
4. **Acionadores → Adicionar acionador**: função `enviarCustos`, origem *Baseado no tempo*, *Contador de minutos*, *A cada 5 minutos*.
5. Recarregue a planilha: aparece o menu **Super Quarta → Enviar custos pro site agora**.

Status aceitos: A cotar, Confirmado, Pago, Cancelado (qualquer outro vira "A cotar").
Linhas sem Item são ignoradas. Edições feitas no painel são sobrescritas na próxima sincronização.
