function test() {
  Logger.log(getData(['PTT']));
}

const TOKEN = 'รหัสจะถูกใส่อัตโนมัติ';

function getFinance(s) {
  const now = Math.floor(Date.now() / 1000);
  const types = 'annualBasicEPS,annualStockholdersEquity,annualTotalLiabilitiesNetMinorityInterest,annualOrdinarySharesNumber';
  const r = UrlFetchApp.fetch('https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/' + encodeURIComponent(s) + '.BK?type=' + types + '&period1=' + (now - 4 * 365 * 86400) + '&period2=' + now, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) { Logger.log(s + ' งบ: HTTP ' + r.getResponseCode()); return {}; }
  const series = {};
  JSON.parse(r.getContentText()).timeseries.result.forEach(x => {
    const k = x.meta.type[0];
    series[k] = (x[k] || []).filter(v => v).sort((a, b) => a.asOfDate.localeCompare(b.asOfDate));
  });
  const last = (k, back) => (series[k] || []).slice(-1 - (back || 0))[0];
  const val = v => v ? v.reportedValue.raw : null;
  const round = n => Math.round(n * 100) / 100;
  const eq = last('annualStockholdersEquity'), sh = val(last('annualOrdinarySharesNumber')), debt = val(last('annualTotalLiabilitiesNetMinorityInterest'));
  if (!eq || (eq.currencyCode && eq.currencyCode !== 'THB')) return {};
  const out = { asof: eq.asOfDate };
  const e = last('annualBasicEPS'), e0 = val(last('annualBasicEPS', 1));
  if (e && (!e.currencyCode || e.currencyCode === 'THB')) {
    out.e = round(val(e));
    if (e0 > 0) out.g = round((val(e) - e0) / e0 * 100);
  }
  if (sh > 0) out.b = round(val(eq) / sh);
  if (debt !== null && val(eq) > 0) out.de = round(debt / val(eq));
  return out;
}

function getData(symbols) {
  const prices = {}, info = {};
  const since = Date.now() / 1000 - 365 * 86400;
  const cache = CacheService.getScriptCache();
  symbols.forEach(s => {
    const hit = cache.get(s);
    if (hit) { const c = JSON.parse(hit); prices[s] = c.price; info[s] = c.info; return; }
    const r = UrlFetchApp.fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(s) + '.BK?range=1y&interval=1wk&events=div', { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) { Logger.log(s + ': HTTP ' + r.getResponseCode()); return; }
    const d = JSON.parse(r.getContentText()).chart.result[0], m = d.meta;
    if (!(m.regularMarketPrice > 0)) return;
    prices[s] = m.regularMarketPrice;
    const div = Object.values((d.events || {}).dividends || {}).filter(x => x.date >= since).reduce((a, x) => a + x.amount, 0);
    info[s] = { div: Math.round(div * 10000) / 10000, high: m.fiftyTwoWeekHigh, low: m.fiftyTwoWeekLow, closes: d.indicators.quote[0].close.filter(v => v > 0) };
    try { Object.assign(info[s], getFinance(s)); } catch (err) { Logger.log(s + ' งบ: ' + err); }
    cache.put(s, JSON.stringify({ price: prices[s], info: info[s] }), 900);
  });
  return { prices, info };
}

function doGet(e) {
  const json = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  if (e.parameter.token !== TOKEN) return json({ error: 'รหัสไม่ถูกต้อง' });
  const symbols = String(e.parameter.symbols || '').split(',').filter(s => /^[A-Z0-9&.\-]{1,12}$/.test(s)).slice(0, 30);
  return json(getData(symbols));
}
