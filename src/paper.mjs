// Paper trading: replays every candle closed since START, then checks the newest signals at the live price.
import { VERSIONS, prepare, replay, asPositions, side, H4 } from './strategy.mjs';
import { klines, coinsForMonth, monthKey } from './binance.mjs';
import { checkOrders } from '../skills/crypto-risk-gate/risk_gate.mjs';

export const START = Date.UTC(2026, 11, 23, 12), CASH = 10000, FEE = 0.001;

/** The orders the bot would send now, each with the gate's verdict. */
export function newOrders(r, v, forming, now) {
  let gross = r.open.reduce((s, p) => s + p.u * p.m, 0);
  const used = { 1: 0, [-1]: 0 }, orders = [];
  for (const s of r.signals) {
    const b = forming[s.k];
    if (!b || r.open.filter(p => p.sd === s.sd).length + used[s.sd] >= v.cap) continue;
    const w = Math.min(v.risk / (s.d / b.o), v.maxW, v.maxG - gross / r.eq);
    if (w < 0.005) continue;
    used[s.sd]++; gross += w * r.eq;
    orders.push({ symbol: s.k, side: side(s.sd), qty: w * r.eq / b.o, entry: b.o, stop: b.o - s.sd * s.d, price: b.c, priceAt: now });
  }
  if (!v.gate) return orders.map(order => ({ order, verdict: 'NO GATE', reasons: [] }));
  const account = { equity: r.eq, peakEquity: r.peak, dayStartEquity: r.dayEq, positions: asPositions(r.open) };
  return checkOrders(orders, account, { ...v.gate, universe: r.signals[0]?.coins ?? null }, now);
}

/** months: {'2026-12': [...10 symbols]}. Missing months are added to it, so save it and pass it back in. */
export async function runPaper(months = {}) {
  for (let d = new Date(START - H4); d.getTime() <= Date.now(); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)))
    months[monthKey(d.getTime())] ??= await coinsForMonth(monthKey(d.getTime()));
  const data = {}, forming = {}; let btcStart;
  for (const s of new Set(['BTCUSDT', ...Object.values(months).flat()])) {
    const k = await klines(s, '4h', START - 900 * H4);
    if (s === 'BTCUSDT') btcStart = k.find(b => b.t === START)?.o;
    forming[s] = k.find(b => !b.done); data[s] = prepare(k.filter(b => b.done));
  }
  const now = Date.now(), last = Math.max(...Object.values(data).map(m => [...m.keys()].pop()));
  return {
    closedAt: last + H4, coins: months[monthKey(last)], btc: btcStart && last >= START ? CASH * data.BTCUSDT.get(last).c / btcStart : CASH,
    versions: VERSIONS.map(v => { const r = replay(data, t => months[monthKey(t)], v, last, { start: START, cash: CASH, fee: FEE }); return { id: v.id, name: v.name, ...r, orders: newOrders(r, v, forming, now) }; }),
  };
}
