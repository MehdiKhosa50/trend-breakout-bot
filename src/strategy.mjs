// Trend Breakout 20/10: the rules, and a candle-by-candle simulator used by both the backtest and the paper bot.
import { checkOrder } from '../skills/crypto-risk-gate/risk_gate.mjs';

export const H4 = 144e5, DAY = 864e5;
export const side = sd => sd > 0 ? 'LONG' : 'SHORT';

const v1 = { id: 'v1', name: 'v1: long only, 1% risk', both: false, risk: 0.01, maxW: 0.25, maxG: 1, cap: 99, fund: 0 };
const v2 = { id: 'v2', name: 'v2: long + short, 2% risk', both: true, risk: 0.02, maxW: 0.25, maxG: 2, cap: 5, fund: 0.11 };
const limits = { maxPositionPct: 25, maxHeatPct: 10 };
export const VERSIONS = [
  v1,
  { ...v1, id: 'v1_gate', name: 'v1 + gate', gate: { ...limits, market: 'spot', riskPct: 1, maxGross: 1, maxPerSide: 10, maxDailyLossPct: 3, maxDrawdownPct: 25 } },
  v2,
  { ...v2, id: 'v2_gate', name: 'v2 + gate', gate: { ...limits, market: 'futures', riskPct: 2, maxGross: 2, maxPerSide: 5, maxDailyLossPct: 6, maxDrawdownPct: 29 } },
];

/**
 * Adds the signals to closed 4h candles and returns them as a Map by open time.
 * Entry: close beyond the highest high / lowest low of the previous 20 days (120 candles).
 * First stop: 2.5 x ATR away, ATR(120) scaled from 4h to daily. Exit: trails the 10-day low / high (60 candles).
 */
export function prepare(bars) {
  const L = 120, X = 60, n = bars.length; let atr = NaN, sum = 0;
  for (let i = 1; i < n; i++) {
    const b = bars[i], p = bars[i - 1].c, tr = Math.max(b.h - b.l, Math.abs(b.h - p), Math.abs(b.l - p));
    if (i <= L) { sum += tr; if (i === L) atr = sum / L; } else atr = (atr * (L - 1) + tr) / L;
    if (i < L) continue;
    let hh = -1, ll = 1e99; for (let j = i - L; j < i; j++) { if (bars[j].h > hh) hh = bars[j].h; if (bars[j].l < ll) ll = bars[j].l; }
    let tl = 1e99, th = -1; for (let j = i - X + 1; j <= i; j++) { if (bars[j].l < tl) tl = bars[j].l; if (bars[j].h > th) th = bars[j].h; }
    Object.assign(b, { up: b.c > hh, dn: b.c < ll, stop: 2.5 * Math.sqrt(6) * atr, tl, th });
  }
  return new Map(bars.map(b => [b.t, b]));
}

export const asPositions = pos => pos.map(p => ({ symbol: p.k, side: side(p.sd), qty: p.u, entry: p.e, stop: p.st, mark: p.m }));

/**
 * Replays every closed candle from `start` to `last`. A signal on one candle is filled at the next candle's open.
 * data: {symbol: Map from prepare()}, coinsAt: time => symbols tradable then, v: one of VERSIONS.
 * opts: {start, cash, fee, lastBar?: {symbol: time of its final candle}, curve?: [] to collect [time, equity]}
 */
export function replay(data, coinsAt, v, last, opts) {
  const { start, cash, fee, lastBar, curve } = opts;
  let eq = cash, pend = [], peak = cash, dayEq = cash, day = null;
  const pos = new Map(), closed = [], blocked = [];
  const close = (p, t, exit) => { pos.delete(p.k); closed.push({ coin: p.k, side: side(p.sd), in: p.t, entry: p.e, out: t, exit, pnl: p.pnl, pct: 100 * p.pnl / p.e0 }); };
  for (let t = start - H4; t <= last; t += H4) {
    const d = Math.floor(t / DAY); if (d !== day) { day = d; dayEq = eq; }

    // 1. Fill the previous candle's signals at this candle's open.
    let gross = 0; for (const p of pos.values()) gross += p.u * p.m;
    for (const s of pend) {
      const b = data[s.k].get(t);
      if (!b || pos.has(s.k) || [...pos.values()].filter(p => p.sd === s.sd).length >= v.cap) continue;
      const w = Math.min(v.risk / (s.d / b.o), v.maxW, v.maxG - gross / eq);
      if (w < 0.005) continue;
      const e0 = eq, u = w * eq / b.o, st = b.o - s.sd * s.d;
      if (v.gate) {
        const r = checkOrder({ symbol: s.k, side: side(s.sd), qty: u, entry: b.o, stop: st },
          { equity: eq, peakEquity: Math.max(peak, eq), dayStartEquity: dayEq, positions: asPositions([...pos.values()]) },
          { ...v.gate, universe: s.coins });
        if (r.verdict === 'BLOCK') { blocked.push({ t, coin: s.k, side: side(s.sd), reasons: r.reasons }); continue; }
      }
      eq -= u * b.o * fee; gross += u * b.o;
      pos.set(s.k, { k: s.k, sd: s.sd, u, e: b.o, m: b.o, st, t, e0, pnl: -u * b.o * fee });
    }
    pend = [];

    // 2. Mark open trades to this candle, and close the ones whose stop was touched (at the open if it gapped past).
    for (const p of [...pos.values()]) {
      const b = data[p.k].get(t);
      if (!b) {   // no candle: if the coin is gone for good, close at its last price
        if (lastBar && t > lastBar[p.k]) { const f = p.u * p.m * fee; eq -= f; p.pnl -= f; close(p, t, p.m); }
        continue;
      }
      const funding = p.sd > 0 ? p.u * p.m * v.fund * 4 / 24 / 365 : 0;
      const hit = p.sd > 0 ? b.l <= p.st : b.h >= p.st;
      const px = hit ? (p.sd > 0 ? Math.min(b.o, p.st) : Math.max(b.o, p.st)) : b.c;
      const g = p.sd * p.u * (px - p.m) - funding - (hit ? p.u * px * fee : 0);
      eq += g; p.pnl += g; p.m = px;
      if (hit) close(p, t, px);
    }

    // 3. Trail the stops, then look for new signals on this candle's close.
    for (const p of pos.values()) { const b = data[p.k].get(t); if (b) p.st = p.sd > 0 ? Math.max(p.st, b.tl) : Math.min(p.st, b.th); }
    const coins = coinsAt(t);
    for (const k of coins) { const b = data[k]?.get(t); if (b && b.stop > 0 && !pos.has(k) && (b.up || (b.dn && v.both))) pend.push({ k, sd: b.up ? 1 : -1, d: b.stop, coins }); }
    peak = Math.max(peak, eq);
    if (curve) curve.push([t + H4, eq]);
  }
  return { eq, peak, dayEq: Math.floor((last + H4) / DAY) === day ? dayEq : eq, open: [...pos.values()], signals: pend, closed, blocked };
}
