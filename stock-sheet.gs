const TOKEN = 'เปลี่ยนเป็นรหัสลับของคุณ';

function doGet(e) {
  const json = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  if (e.parameter.token !== TOKEN) return json({ error: 'รหัสไม่ถูกต้อง' });
  const symbols = String(e.parameter.symbols || '').split(',').filter(s => /^[A-Z0-9&.\-]{1,12}$/.test(s)).slice(0, 50);
  if (!symbols.length) return json({ prices: {} });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName('prices') || ss.insertSheet('prices');
    sh.clear();
    sh.getRange(1, 1, symbols.length, 1).setValues(symbols.map(s => [s]));
    sh.getRange(1, 2, symbols.length, 1).setFormulas(symbols.map((s, i) => ['=IFERROR(GOOGLEFINANCE("BKK:"&A' + (i + 1) + ',"price"),"")']));
    SpreadsheetApp.flush();
    Utilities.sleep(2000);
    const prices = {};
    sh.getRange(1, 1, symbols.length, 2).getValues().forEach(r => { if (typeof r[1] === 'number' && r[1] > 0) prices[r[0]] = r[1]; });
    return json({ prices });
  } finally {
    lock.releaseLock();
  }
}
