function test() {
  Logger.log(getData(['PTT']));
}

const TOKEN = 'รหัสจะถูกใส่อัตโนมัติ';

function getFinance(s, ccy, cache) {
  const now = Math.floor(Date.now() / 1000);
  const types = 'annualBasicEPS,annualDilutedEPS,annualNetIncomeCommonStockholders,annualStockholdersEquity,annualCommonStockEquity,annualShareIssued,annualTotalLiabilitiesNetMinorityInterest,annualOrdinarySharesNumber,annualOperatingCashFlow,annualFreeCashFlow,annualCashDividendsPaid';
  const r = UrlFetchApp.fetch('https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/' + encodeURIComponent(s) + '?type=' + types + '&period1=' + (now - 6 * 365 * 86400) + '&period2=' + now, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) { Logger.log(s + ' งบ: HTTP ' + r.getResponseCode()); return {}; }
  const series = {};
  JSON.parse(r.getContentText()).timeseries.result.forEach(x => {
    const k = x.meta.type[0];
    series[k] = (x[k] || []).filter(v => v).sort((a, b) => a.asOfDate.localeCompare(b.asOfDate));
  });
  const last = (k, back) => (series[k] || []).slice(-1 - (back || 0))[0];
  const val = v => v ? v.reportedValue.raw : null;
  const round = n => Math.round(n * 100) / 100;
  const eq = last('annualStockholdersEquity') || last('annualCommonStockEquity'), sh = val(last('annualOrdinarySharesNumber') || last('annualShareIssued')), debt = val(last('annualTotalLiabilitiesNetMinorityInterest'));
  const first = eq || last('annualBasicEPS') || last('annualDilutedEPS');
  if (!first) return {};
  const fc = first.currencyCode || ccy;
  if (fc !== ccy && s.indexOf('.') < 0) return {};
  const rate = getRate(fc, cache);
  if (!rate) return {};
  const out = { asof: first.asOfDate };
  // EPS รายปี: ใช้ Basic ก่อน ถ้าไม่มีใช้ Diluted ถ้ายังไม่มีคำนวณจากกำไรสุทธิ / จำนวนหุ้น
  const thb = v => !v.currencyCode || v.currencyCode === fc;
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
    out.e = round(now1 * rate);
    // ปีก่อนหน้า และค่าเฉลี่ยปีก่อนๆ (ไม่รวมปีล่าสุด สูงสุด 5 ปี ต้องมีอย่างน้อย 2 ปี)
    const past = dates.slice(0, -1).slice(-5).map(d => eps[d]);
    if (past.length) out.ep = round(prev * rate);
    if (past.length > 1) out.ea = round(past.reduce((a, v) => a + v, 0) / past.length * rate);
    if (prev > 0) out.g = round((now1 - prev) / prev * 100);
  }
  // จำนวนปีที่มีงบกำไร และจำนวนปีที่ไม่มีกำไร
  if (dates.length) { out.ny = dates.length; out.loss = dates.filter(d => eps[d] <= 0).length; }
  // กระแสเงินสดปีล่าสุด ใช้เฉพาะเมื่อเป็นรอบเดียวกับงบ
  const same = k => { const v = last(k); return v && v.asOfDate === first.asOfDate ? val(v) : null; };
  out.ocf = same('annualOperatingCashFlow');
  out.fcf = same('annualFreeCashFlow');
  out.ni = same('annualNetIncomeCommonStockholders');
  const paid = same('annualCashDividendsPaid');
  out.dp = paid === null ? null : Math.abs(paid);
  if (eq && sh > 0) out.b = round(val(eq) / sh * rate);
  if (eq && debt !== null && val(eq) > 0) out.de = round(debt / val(eq));
  return out;
}

// PTT = หุ้นไทย, US:AAPL = อเมริกา, HK:0700 = ฮ่องกง, JP:7203 = ญี่ปุ่น
const MARKETS = { US: '', HK: '.HK', JP: '.T' };

function toYahoo(s) {
  const p = s.split(':');
  if (p.length === 1) return s + '.BK';
  return MARKETS[p[0]] === undefined ? null : p[1] + MARKETS[p[0]];
}

function getChart(y, query) {
  const r = UrlFetchApp.fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(y) + '?' + query, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) { Logger.log(y + ': HTTP ' + r.getResponseCode()); return null; }
  return JSON.parse(r.getContentText()).chart.result[0];
}

// อัตราแลกเปลี่ยนเป็นบาท
function getRate(ccy, cache) {
  if (ccy === 'THB') return 1;
  const hit = cache.get('fx:' + ccy);
  if (hit) return Number(hit);
  const d = getChart(ccy + 'THB=X', 'range=1d&interval=1d');
  const rate = d && d.meta.regularMarketPrice;
  if (!(rate > 0)) return null;
  cache.put('fx:' + ccy, String(rate), 600);
  return rate;
}

// จ่ายปันผลติดต่อกันกี่ปี (นับปีปฏิทินที่จบแล้ว ย้อนได้ไม่เกิน 10 ปี)
function divYears(y) {
  const d = getChart(y, 'range=10y&interval=1mo&events=div');
  if (!d) return null;
  const paid = {};
  Object.values((d.events || {}).dividends || {}).forEach(x => paid[new Date(x.date * 1000).getUTCFullYear()] = true);
  let year = new Date().getUTCFullYear() - 1, n = 0;
  while (paid[year - n]) n++;
  return n;
}

// คีย์อยู่หลังบ้านเท่านั้น ห้ามใส่คีย์จริงในไฟล์บน GitHub
const FINNHUB_KEY = '';

// เติมช่องที่ Yahoo ไม่มี (หุ้นอเมริกา)
function addFinnhub(sym, o, rate, cache) {
  if (!FINNHUB_KEY || (o.e != null && o.b != null)) return;
  let m = JSON.parse(cache.get('fh:' + sym) || 'null');
  if (!m) {
    const r = UrlFetchApp.fetch('https://finnhub.io/api/v1/stock/metric?metric=all&symbol=' + encodeURIComponent(sym) + '&token=' + FINNHUB_KEY, { muteHttpExceptions: true });
    Utilities.sleep(1100);
    if (r.getResponseCode() !== 200) { Logger.log(sym + ' Finnhub: HTTP ' + r.getResponseCode()); return; }
    const a = JSON.parse(r.getContentText()).metric || {};
    m = { e: a.epsTTM, b: a.bookValuePerShareQuarterly || a.bookValuePerShareAnnual, de: a['totalDebt/totalEquityQuarterly'], g: a.epsGrowthTTMYoy };
    cache.put('fh:' + sym, JSON.stringify(m), 21600);
  }
  [['e', rate], ['b', rate], ['de', 1], ['g', 1]].forEach(x => {
    if (o[x[0]] == null && typeof m[x[0]] === 'number') o[x[0]] = Math.round(m[x[0]] * x[1] * 100) / 100;
  });
}

function getData(symbols) {
  const prices = {}, info = {};
  const since = Date.now() / 1000 - 365 * 86400;
  const cache = CacheService.getScriptCache();
  symbols.forEach(s => {
    const hit = cache.get('v7:' + s);
    if (hit) { const c = JSON.parse(hit); prices[s] = c.price; info[s] = c.info; return; }
    const y = toYahoo(s);
    if (!y) return;
    const d = getChart(y, 'range=1y&interval=1d&events=div');
    if (!d || !(d.meta.regularMarketPrice > 0)) return;
    const m = d.meta, ccy = m.currency || 'THB', rate = getRate(ccy, cache);
    if (!rate) return;
    const thb = n => Math.round(n * rate * 100) / 100;
    prices[s] = thb(m.regularMarketPrice);
    const div = Object.values((d.events || {}).dividends || {}).filter(x => x.date >= since).reduce((a, x) => a + x.amount, 0);
    info[s] = { div: Math.round(div * rate * 10000) / 10000, high: thb(m.fiftyTwoWeekHigh), low: thb(m.fiftyTwoWeekLow), closes: [], dates: [], ccy: ccy, rate: rate, native: m.regularMarketPrice };
    d.indicators.quote[0].close.forEach((v, i) => {
      if (!(v > 0)) return;
      info[s].closes.push(thb(v));
      info[s].dates.push(new Date((d.timestamp[i] + 7 * 3600) * 1000).toISOString().slice(0, 10));
    });
    // สภาพคล่อง: มูลค่าซื้อขายเฉลี่ย 60 วันทำการล่าสุด (บาท)
    const q = d.indicators.quote[0];
    const traded = q.close.map((v, i) => v > 0 && q.volume && q.volume[i] != null ? v * q.volume[i] * rate : null).filter(v => v !== null).slice(-60);
    if (traded.length >= 20) info[s].liq = Math.round(traded.reduce((a, v) => a + v, 0) / traded.length);
    try {
      let n = cache.get('dy:' + s);
      if (n === null) { n = divYears(y); if (n !== null) cache.put('dy:' + s, String(n), 21600); }
      if (n !== null) info[s].dyr = Number(n);
    } catch (err) { Logger.log(s + ' ปันผลย้อนหลัง: ' + err); }
    try {
      // งบการเงินเปลี่ยนไม่บ่อย เก็บไว้ 6 ชั่วโมง
      let f = JSON.parse(cache.get('fin3:' + s) || 'null');
      if (!f) { f = getFinance(y, ccy, cache); if (f.asof) cache.put('fin3:' + s, JSON.stringify(f), 21600); }
      Object.assign(info[s], f);
    } catch (err) { Logger.log(s + ' งบ: ' + err); }
    const us = s.indexOf('US:') === 0;
    try { if (us) addFinnhub(s.slice(3), info[s], rate, cache); } catch (err) { Logger.log(s + ' Finnhub: ' + err); }
    if (!(us && info[s].b == null)) cache.put('v7:' + s, JSON.stringify({ price: prices[s], info: info[s] }), 60);
  });
  return { prices, info };
}

function doGet(e) {
  const json = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  if (e.parameter.token !== TOKEN) return json({ error: 'รหัสไม่ถูกต้อง' });
  const symbols = String(e.parameter.symbols || '').split(',').filter(s => /^([A-Z]{2}:)?[A-Z0-9&.\-]{1,12}$/.test(s)).slice(0, 30);
  return json(getData(symbols));
}
