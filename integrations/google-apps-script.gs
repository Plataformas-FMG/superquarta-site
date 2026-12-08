/**
 * Super Quarta · ponte Google Forms/Planilha <-> site
 *
 * Cole este arquivo em: Planilha de respostas → Extensões → Apps Script.
 * Depois siga docs/GOOGLE-SHEETS.md (Propriedades do script, gatilho e implantação).
 *
 * 1) Form → site: quando alguém responde o Google Forms antigo, o gatilho
 *    onFormSubmit manda a resposta pro site (entra no banco e na lista).
 * 2) Site → planilha: quando alguém confirma pelo site, o site chama doPost
 *    e a linha é adicionada na aba de respostas (coluna ORIGEM = "site").
 */

function props_() {
  var p = PropertiesService.getScriptProperties();
  return {
    siteUrl: (p.getProperty('SITE_URL') || '').replace(/\/$/, ''),
    secret: p.getProperty('SECRET') || '',
    edition: Number(p.getProperty('EDITION_NUMBER') || '0'),
    sheetName: p.getProperty('SHEET_NAME') || 'Respostas ao formulário 1',
  };
}

function norm_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
}

function pick_(named, keys) {
  for (var h in named) {
    var H = norm_(h);
    for (var i = 0; i < keys.length; i++) {
      if (H.indexOf(keys[i]) !== -1) {
        var v = named[h];
        return Array.isArray(v) ? String(v[0] || '').trim() : String(v || '').trim();
      }
    }
  }
  return '';
}

/** Gatilho instalável: "Ao enviar formulário" (da planilha). */
function onFormSubmit(e) {
  var cfg = props_();
  var n = e.namedValues || {};
  var payload = {
    edition_number: cfg.edition,
    timestamp: pick_(n, ['CARIMBO', 'TIMESTAMP']),
    invited_by: pick_(n, ['CONVIDOU']),
    full_name: pick_(n, ['NOME']),
    phone: pick_(n, ['WHATSAPP', 'TELEFONE']),
    instagram: pick_(n, ['INSTAGRAM']),
    company: pick_(n, ['EMPRESA']),
    job_title: pick_(n, ['CARGO']),
    consent: pick_(n, ['ACEITO']),
    would_invite: pick_(n, ['CONVIDARIA']),
  };
  var res = UrlFetchApp.fetch(cfg.siteUrl + '/api/integrations/google-forms', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + cfg.secret },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  console.log('site respondeu', res.getResponseCode(), res.getContentText());
}

/** Web app: recebe confirmações feitas no site e adiciona na planilha. */
function doPost(e) {
  var cfg = props_();
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) {}
  if (!cfg.secret || body.secret !== cfg.secret) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'unauthorized' })).setMimeType(ContentService.MimeType.JSON);
  }
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(cfg.sheetName);
  if (!sheet) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'sheet_not_found' })).setMimeType(ContentService.MimeType.JSON);
  }
  // garante a coluna ORIGEM no cabeçalho (coluna 10)
  if (String(sheet.getRange(1, 10).getValue()) === '') sheet.getRange(1, 10).setValue('ORIGEM');
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet.appendRow(body.row || []);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

/**
 * 3) Site → planilha SEM publicar como app da web (bom pra quem é só editor da planilha):
 *    gatilho de tempo "a cada 5 minutos" chamando esta função. Ela busca no site quem
 *    confirmou depois da última busca e adiciona as linhas (coluna ORIGEM = site/portaria/manual).
 *    Use isto OU o doPost, não os dois, pra não duplicar linhas.
 */
function puxarConfirmacoesDoSite() {
  var cfg = props_();
  var p = PropertiesService.getScriptProperties();
  var since = p.getProperty('LAST_SYNC') || '';
  var url = cfg.siteUrl + '/api/integrations/rsvps?edition=' + cfg.edition + (since ? '&since=' + encodeURIComponent(since) : '');
  var res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + cfg.secret }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    console.log('site respondeu', res.getResponseCode(), res.getContentText().slice(0, 200));
    return;
  }
  var body = JSON.parse(res.getContentText());
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(cfg.sheetName);
  if (!sheet) return console.log('aba não encontrada: ' + cfg.sheetName);
  if (body.rows && body.rows.length) {
    if (String(sheet.getRange(1, 10).getValue()) === '') sheet.getRange(1, 10).setValue('ORIGEM');
    sheet.getRange(sheet.getLastRow() + 1, 1, body.rows.length, body.rows[0].length).setValues(body.rows);
  }
  if (body.last) p.setProperty('LAST_SYNC', body.last);
  console.log((body.rows || []).length + ' confirmações novas adicionadas.');
}
