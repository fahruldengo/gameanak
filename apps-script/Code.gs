/**
 * OPSIONAL — Simpan progress belajar ke Google Sheets.
 * 1. Buat Google Sheet baru → Extensions → Apps Script → tempel file ini.
 * 2. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 * 3. Salin URL Web App ke js/config.js (SHEETS_URL).
 * Hanya GET (tanpa preflight CORS). Satu baris per perangkat, diperbarui otomatis.
 */
const SHEET = 'Progress';
const HEADERS = ['device', 'updated', 'animals', 'letters', 'numbers', 'percent', 'stars', 'quiz_best', 'games'];

function doGet(e) {
  const p = e.parameter || {};
  const sh = getSheet_();
  if (p.action === 'save' && p.device) {
    const row = [p.device, new Date(), +p.animals || 0, +p.letters || 0, +p.numbers || 0,
                 +p.percent || 0, +p.stars || 0, +p.quiz || 0, p.games || '{}'];
    const ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues().map(r => r[0]);
    const idx = ids.indexOf(p.device);
    if (idx >= 0) sh.getRange(idx + 2, 1, 1, row.length).setValues([row]);
    else sh.appendRow(row);
    return json_({ ok: true });
  }
  if (p.action === 'list') {
    const values = sh.getDataRange().getValues();
    return json_({ ok: true, rows: values.slice(1).map(r => Object.fromEntries(HEADERS.map((h, i) => [h, r[i]]))) });
  }
  return json_({ ok: false, error: 'action tidak dikenal' });
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.appendRow(HEADERS); sh.setFrozenRows(1); }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
