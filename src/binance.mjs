// Public Binance market data. No account and no API key.
import { H4, DAY } from './strategy.mjs';

const API = 'https://data-api.binance.vision/api/v3/', TOP = 10;
const STABLE = /^(USDC|TUSD|USDP|FDUSD|DAI|EUR|GBP|AUD|USDS|PAXG|XAUT|EURI|AEUR|USD1|XUSD|BFUSD|USDE|RLUSD|U|WBTC|WBETH|BNSOL|BUSD|PAX|USDSB|SUSD|UST|USTC|TRY|BRL|NGN|RUB|UAH|BIDR|IDRT|BVND)$/;
const isLeveraged = b => /(UP|DOWN|BULL|BEAR)$/.test(b) && !/^(JUP|SYRUP)$/.test(b);
export const monthKey = t => new Date(t).toISOString().slice(0, 7);
const wait = ms => new Promise(r => setTimeout(r, ms));

export async function get(path) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(API + path);
      if (r.status === 429 || r.status === 418) await wait(20000);   // rate limit
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { if (i === 5) throw new Error(path + ': ' + e.message); await wait(2000 * (i + 1)); }
  }
}

/** Runs fn over the list, 8 at a time. */
export async function each(list, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (next < list.length) await fn(list[next++]); }));
}

export async function klines(symbol, interval, from, to) {
  const step = interval === '1d' ? DAY : H4, out = [];
  for (let st = from; ;) {
    const j = await get(`klines?symbol=${symbol}&interval=${interval}&startTime=${st}${to ? '&endTime=' + to : ''}&limit=1000`);
    for (const x of j) out.push({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], q: +x[7], done: x[6] < Date.now() });
    if (j.length < 1000) return out;
    st = j[j.length - 1][0] + step;
  }
}

/** Every USDT coin Binance has listed, delisted ones included. Leaves out stablecoins, wrapped and leveraged tokens. */
export async function usdtCoins() {
  return (await get('exchangeInfo')).symbols.filter(s => s.quoteAsset === 'USDT' && !STABLE.test(s.baseAsset) && !isLeveraged(s.baseAsset)).map(s => s.symbol);
}

/** Tokenised stocks (names ending in B, listed from June 2026) are not crypto. */
const isStock = (symbol, listedAt) => /BUSDT$/.test(symbol) && listedAt >= Date.UTC(2026, 5, 1);

/** The 10 coins with the most volume in the 30 days before month start m0. Uses only candles from before m0. */
export function pickTop(daily, listedAt, m0) {
  const out = [];
  for (const [s, all] of Object.entries(daily)) {
    const d = all.filter(x => x.t < m0 && x.t >= m0 - 61 * DAY);
    if (d.length < 61 || isStock(s, listedAt(s))) continue;
    const w = d.slice(-31); let v = 0, q = 0;
    for (let i = 1; i < w.length; i++) { v += Math.log(w[i].c / w[i - 1].c) ** 2; q += w[i].q; }
    if (Math.sqrt(v / 30 * 365) >= 0.1) out.push([s, q]);   // under 10% yearly volatility = a pegged coin
  }
  return out.sort((a, b) => b[1] - a[1]).slice(0, TOP).map(x => x[0]);
}

export async function coinsForMonth(key) {
  const m0 = Date.parse(key + '-01T00:00:00Z'), daily = {}, listed = {};
  await each(await usdtCoins(), async s => {
    const d = await klines(s, '1d', m0 - 61 * DAY, m0 - 1);
    if (d.length < 61) return;
    daily[s] = d;
    if (/BUSDT$/.test(s)) listed[s] = (await get(`klines?symbol=${s}&interval=1d&startTime=0&limit=1`))[0][0];
  });
  const top = pickTop(daily, s => listed[s] ?? 0, m0);
  if (top.length < TOP) throw new Error(`only ${top.length} coins found for ${key}`);
  return top;
}
