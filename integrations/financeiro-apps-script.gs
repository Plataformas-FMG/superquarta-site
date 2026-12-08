/**
 * Super Quarta · planilha financeira -> site (aba Custos do painel)
 *
 * Cole este arquivo em: Planilha "Financeiro" → Extensões → Apps Script.
 * Passo a passo completo em docs/GOOGLE-SHEETS.md (parte 2).
 *
 * Lê a aba "Custos" (Categoria, Item, Fornecedor, Qtd, Valor unitário, Total,
 * Já pago, Status, Observação) e manda tudo pro site, que substitui os custos
 * da edição. Roda pelo menu "Super Quarta" e sozinho a cada 5 minutos.
 */

function cfg_() {
  var p = PropertiesService.getScriptProperties();
  return {
    siteUrl: (p.getProperty('SITE_URL') || '').replace(/\/$/, ''),
    secret: p.getProperty('SECRET') || '',
    edition: Number(p.getProperty('EDITION_NUMBER') || '0'),
    sheetName: p.getProperty('SHEET_NAME') || 'Custos',
  };
}

/** Cria o menu "Super Quarta" quando a planilha abre. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Super Quarta')
    .addItem('Enviar custos pro site agora', 'enviarCustosComAviso')
    .addToUi();
}

function enviarCustosComAviso() {
  var r = enviarCustos();
  SpreadsheetApp.getActiveSpreadsheet().toast(r, 'Super Quarta', 6);
}

/** Função do gatilho de tempo. Também pode rodar manualmente. */
function enviarCustos() {
  var c = cfg_();
  if (!c.siteUrl || !c.secret || !c.edition) return 'Faltam SITE_URL, SECRET ou EDITION_NUMBER nas propriedades do script.';
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(c.sheetName);
  if (!sheet) return 'Não achei a aba "' + c.sheetName + '".';

  var values = sheet.getDataRange().getValues();
  var head = values.shift().map(function (h) {
    return String(h).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  });
  var col = function (name) { return head.indexOf(name); };
  var idx = {
    category: col('categoria'), item: col('item'), supplier: col('fornecedor'), qty: col('qtd'),
    unit_price: col('valor unitario'), total: col('total'), paid: col('ja pago'), status: col('status'), notes: col('observacao'),
  };
  if (idx.item < 0) return 'A aba precisa de uma coluna "Item" na linha 1.';

  var rows = values
    .filter(function (r) { return String(r[idx.item] || '').trim() !== ''; })
    .map(function (r) {
      var o = {};
      for (var k in idx) o[k] = idx[k] >= 0 ? r[idx[k]] : '';
      return o;
    });

  var res = UrlFetchApp.fetch(c.siteUrl + '/api/integrations/costs', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + c.secret },
    payload: JSON.stringify({ edition_number: c.edition, rows: rows }),
    muteHttpExceptions: true,
  });
  var msg = res.getResponseCode() === 200
    ? rows.length + ' itens enviados pro site.'
    : 'O site recusou (' + res.getResponseCode() + '): ' + res.getContentText().slice(0, 200);
  console.log(msg);
  return msg;
}
