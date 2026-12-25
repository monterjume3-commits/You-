function test() {
  Logger.log(getData(['PTT']));
}

const TOKEN = 'รหัสจะถูกใส่อัตโนมัติ';

function getData(symbols) {
  const prices = {}, info = {};
  const since = Date.now() / 1000 - 365 * 86400;
  symbols.forEach(s => {
    const r = UrlFetchApp.fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(s) + '.BK?range=1y&interval=1wk&events=div', { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) { Logger.log(s + ': HTTP ' + r.getResponseCode()); return; }
    const d = JSON.parse(r.getContentText()).chart.result[0], m = d.meta;
    if (!(m.regularMarketPrice > 0)) return;
    prices[s] = m.regularMarketPrice;
    const div = Object.values((d.events || {}).dividends || {}).filter(x => x.date >= since).reduce((a, x) => a + x.amount, 0);
    info[s] = { div: Math.round(div * 10000) / 10000, high: m.fiftyTwoWeekHigh, low: m.fiftyTwoWeekLow, closes: d.indicators.quote[0].close.filter(v => v > 0) };
  });
  return { prices, info };
}

function doGet(e) {
  const json = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  if (e.parameter.token !== TOKEN) return json({ error: 'รหัสไม่ถูกต้อง' });
  const symbols = String(e.parameter.symbols || '').split(',').filter(s => /^[A-Z0-9&.\-]{1,12}$/.test(s)).slice(0, 30);
  return json(getData(symbols));
}
