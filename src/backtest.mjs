// Downloads the history and measures every version on it.
import { VERSIONS, prepare, replay, H4, DAY } from './strategy.mjs';
import { usdtCoins, klines, pickTop, each, monthKey } from './binance.mjs';

export const START = Date.UTC(2018, 0, 1);
export const PERIODS = {
  'All': [START, Infinity],
  '2018-2022': [START, Date.UTC(2023, 0, 1)],
  '2023-Mar 2025': [Date.UTC(2023, 0, 1), Date.UTC(2025, 3, 1)],
  'Apr 2025-now': [Date.UTC(2025, 3, 1), Infinity],
};

/** Every coin's candles, plus each month's top 10 picked with only the data known at that time. */
export async function loadHistory(log = () => {}) {
  const daily = {}, coins = {}, raw = {}, names = await usdtCoins();
  log(`daily candles for ${names.length} coins`);
  await each(names, async s => { const d = (await klines(s, '1d', START - 200 * DAY)).filter(b => b.done); if (d.length) daily[s] = d; });
  for (let m = 0; Date.UTC(2018, m, 1) <= Date.now(); m++) { const m0 = Date.UTC(2018, m, 1); coins[monthKey(m0)] = pickTop(daily, s => daily[s][0].t, m0); }
  const need = [...new Set(Object.values(coins).flat())];
  log(`4h candles for the ${need.length} coins that made a monthly top 10`);
  await each(need, async s => {
    const k = (await klines(s, '4h', START - 200 * DAY)).filter(b => b.done);
    const gap = k.findIndex((b, i) => i && b.t >= START && b.t - k[i - 1].t > 72 * 36e5);   // a ticker reused by another coin
    raw[s] = gap > 0 ? k.slice(0, gap) : k;
  });
  return { coins, raw };
}

const r1 = x => Math.round(x * 10) / 10;
/** Return, yearly return and worst drop between two times, from [time, value] points. */
export function stats(curve, a, b) {
  const before = curve.filter(x => x[0] <= a).pop(), c = curve.filter(x => x[0] > a && x[0] <= b);
  if (before) c.unshift(before);
  let peak = 0, dd = 0; for (const [, v] of c) { peak = Math.max(peak, v); dd = Math.max(dd, 1 - v / peak); }
  const g = c[c.length - 1][1] / c[0][1], years = (c[c.length - 1][0] - c[0][0]) / (365.25 * DAY);
  return { totalPct: r1(100 * (g - 1)), perYearPct: r1(100 * (g ** (1 / years) - 1)), worstDropPct: r1(100 * dd) };
}

export function backtest({ coins, raw }, { fee = 0.001, cash = 10000, versions = VERSIONS } = {}) {
  const data = {}, lastBar = {};
  for (const s in raw) { data[s] = prepare(raw[s].map(b => ({ ...b }))); lastBar[s] = raw[s][raw[s].length - 1].t; }
  const last = Math.max(...Object.values(lastBar)), byDay = {};
  const coinsAt = t => byDay[Math.floor(t / DAY)] ??= coins[monthKey(t)] ?? [];
  const btc = raw.BTCUSDT.filter(b => b.t >= START - H4).map(b => [b.t + H4, b.c]);
  const months = Object.keys(coins).map(k => Date.parse(k + '-01T00:00:00Z')).concat(last + H4);
  const monthly = curve => { let i = 0; return months.map(m => { while (i + 1 < curve.length && curve[i + 1][0] <= m) i++; return curve[i][1]; }); };
  const describe = (name, curve, closed, blocked) => {
    const m = monthly(curve), ret = m.slice(1).map((x, i) => x / m[i] - 1), out = { name, periods: {}, years: {}, monthly: m.map(x => Math.round(x / m[0] * 1000) / 1000) };
    for (const [k, [a, b]] of Object.entries(PERIODS)) {
      out.periods[k] = stats(curve, a, b);
      if (closed) { const t = closed.filter(x => x.in >= a && x.in < b); Object.assign(out.periods[k], { trades: t.length, winPct: Math.round(100 * t.filter(x => x.pnl > 0).length / t.length), blocked: blocked.filter(x => x.t >= a && x.t < b).length }); }
    }
    for (let y = 2018; Date.UTC(y, 0, 1) < last; y++) out.years[y] = stats(curve, Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1)).totalPct;
    return Object.assign(out, { winningMonthsPct: Math.round(100 * ret.filter(x => x > 0).length / ret.length), worstMonthPct: r1(100 * Math.min(...ret)) });
  };
  return {
    from: '2018-01-01', to: new Date(last + H4).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', feePct: fee * 100,
    months: months.map(m => new Date(m).toISOString().slice(0, 10)), btc: describe('Holding BTC', btc),
    versions: Object.fromEntries(versions.map(v => { const curve = [], r = replay(data, coinsAt, v, last, { start: START, cash, fee, lastBar, curve }); return [v.id, describe(v.name, curve, r.closed, r.blocked)]; })),
  };
}
