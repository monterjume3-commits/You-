function test() {
  Logger.log(getData(['PTT']));
}

const TOKEN = 'รหัสจะถูกใส่อัตโนมัติ';

function getFinance(s) {
  const now = Math.floor(Date.now() / 1000);
  const types = 'annualBasicEPS,annualDilutedEPS,annualNetIncomeCommonStockholders,annualStockholdersEquity,annualTotalLiabilitiesNetMinorityInterest,annualOrdinarySharesNumber';
  const r = UrlFetchApp.fetch('https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/' + encodeURIComponent(s) + '.BK?type=' + types + '&period1=' + (now - 6 * 365 * 86400) + '&period2=' + now, { muteHttpExceptions: true });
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
  // EPS รายปี: ใช้ Basic ก่อน ถ้าไม่มีใช้ Diluted ถ้ายังไม่มีคำนวณจากกำไรสุทธิ / จำนวนหุ้น
  const thb = v => !v.currencyCode || v.currencyCode === 'THB';
  const eps = {};
  const shares = {};
  (series.annualOrdinarySharesNumber || []).forEach(v => shares[v.asOfDate] = val(v));
  (series.annualNetIncomeCommonStockholders || []).filter(thb).forEach(v => {
    if (shares[v.asOfDate] > 0) eps[v.asOfDate] = val(v) / shares[v.asOfDate];
  });
  ['annualDilutedEPS', 'annualBasicEPS'].forEach(k => (series[k] || []).filter(thb).forEach(v => eps[v.asOfDate] = val(v)));
  const dates = Object.keys(eps).sort();
  if (dates.length) {
    const now1 = eps[dates[dates.length - 1]], prev = eps[dates[dates.length - 2]];
    out.e = round(now1);
    // ปีก่อนหน้า และค่าเฉลี่ยปีก่อนๆ (ไม่รวมปีล่าสุด สูงสุด 5 ปี ต้องมีอย่างน้อย 2 ปี)
    const past = dates.slice(0, -1).slice(-5).map(d => eps[d]);
    if (past.length) out.ep = round(prev);
    if (past.length > 1) out.ea = round(past.reduce((a, v) => a + v, 0) / past.length);
    if (prev > 0) out.g = round((now1 - prev) / prev * 100);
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
    const hit = cache.get('v4:' + s);
    if (hit) { const c = JSON.parse(hit); prices[s] = c.price; info[s] = c.info; return; }
    const r = UrlFetchApp.fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(s) + '.BK?range=1y&interval=1d&events=div', { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) { Logger.log(s + ': HTTP ' + r.getResponseCode()); return; }
    const d = JSON.parse(r.getContentText()).chart.result[0], m = d.meta;
    if (!(m.regularMarketPrice > 0)) return;
    prices[s] = m.regularMarketPrice;
    const div = Object.values((d.events || {}).dividends || {}).filter(x => x.date >= since).reduce((a, x) => a + x.amount, 0);
    info[s] = { div: Math.round(div * 10000) / 10000, high: m.fiftyTwoWeekHigh, low: m.fiftyTwoWeekLow, closes: [], dates: [] };
    d.indicators.quote[0].close.forEach((v, i) => {
      if (!(v > 0)) return;
      info[s].closes.push(Math.round(v * 100) / 100);
      info[s].dates.push(new Date((d.timestamp[i] + 7 * 3600) * 1000).toISOString().slice(0, 10));
    });
    try { Object.assign(info[s], getFinance(s)); } catch (err) { Logger.log(s + ' งบ: ' + err); }
    cache.put('v4:' + s, JSON.stringify({ price: prices[s], info: info[s] }), 900);
  });
  return { prices, info };
}

function doGet(e) {
  const json = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  if (e.parameter.token !== TOKEN) return json({ error: 'รหัสไม่ถูกต้อง' });
  const symbols = String(e.parameter.symbols || '').split(',').filter(s => /^[A-Z0-9&.\-]{1,12}$/.test(s)).slice(0, 30);
  return json(getData(symbols));
}
