// Crypto risk gate: says PASS or BLOCK for each order before it is sent.
// No dependencies. Runs in Node 18+ and in the browser. It never places, edits or resizes an order.
// Anything missing or not a number is a BLOCK. Exits are never blocked by a limit.

export const DEFAULTS = {
  market: 'futures',      // 'spot' also blocks shorts and leverage
  universe: null,         // allowed symbols, e.g. ['BTCUSDT']; null = any
  blocked: [],            // symbols you never want to enter
  riskPct: 2,             // most a trade may lose if its stop is hit, % of equity
  riskTolerance: 0.10,    // price may move a little after sizing: 2% risk may reach 2.2%
  maxPositionPct: 25,     // one position, % of equity
  maxGross: 2,            // all positions together, x equity
  maxPerSide: 5,          // open longs, and open shorts
  maxHeatPct: 10,         // loss vs entry if every stop hits at once, % of equity
  maxDailyLossPct: 6,     // down this much since 00:00 UTC: no new entries today
  maxDrawdownPct: 29,     // down this much from the peak: no new entries until equity recovers
  maxPriceAgeSec: 120,    // live price older than this: BLOCK
  liqBuffer: 1.25,        // isolated margin: liquidation must sit at least 1.25x the stop distance away
  maintMarginPct: 2,      // cautious maintenance margin guess; check your exchange's tier table
};

const ok = x => typeof x === 'number' && Number.isFinite(x);
const pos = x => ok(x) && x > 0;
const p2 = x => (Math.round(x * 100) / 100) + '%';
const dir = side => side === 'LONG' ? 1 : side === 'SHORT' ? -1 : 0;

/** Loss vs entry if this position's stop is hit (0 once the trailing stop is past entry). */
const heatOf = p => Math.max(0, dir(p.side) * (p.entry - p.stop) * p.qty);

/**
 * order:   {symbol, side:'LONG'|'SHORT', qty, entry, stop, price?, priceAt?, margin?:'isolated'|'cross', leverage?, reduceOnly?}
 * account: {equity, peakEquity, dayStartEquity, positions:[{symbol, side, qty, entry, stop, mark}]}
 * Returns  {verdict:'PASS'|'BLOCK', reasons:[{rule, text}], riskPct, heatPct}
 */
export function checkOrder(order, account, config = {}, now = Date.now()) {
  const c = { ...DEFAULTS, ...config }, reasons = [];
  const block = (rule, text) => reasons.push({ rule, text });
  const done = extra => ({ verdict: reasons.length ? 'BLOCK' : 'PASS', reasons, ...extra });
  const o = order || {}, a = account || {}, sd = dir(o.side);

  if (!o.symbol || !sd || !pos(o.qty)) { block('format', 'needs a symbol, side LONG or SHORT, and a quantity above 0'); return done(); }
  const held = Array.isArray(a.positions) ? a.positions : null;
  if (!held) { block('account', 'open positions are unknown'); return done(); }

  if (o.reduceOnly) {                       // exits skip every limit below
    const p = held.find(x => x.symbol === o.symbol && x.side === o.side);
    if (!p) block('exit', `no open ${o.side} in ${o.symbol} to close`);
    else if (o.qty > p.qty * (1 + 1e-9)) block('exit', `closing ${o.qty} but only ${p.qty} is open`);
    return done();
  }

  if (!pos(a.equity) || !pos(a.peakEquity) || !pos(a.dayStartEquity)) { block('account', 'equity, peak equity or day-start equity is unknown'); return done(); }
  if (held.some(p => !dir(p.side) || ![p.qty, p.entry, p.stop, p.mark].every(pos))) { block('account', 'an open position has no valid side, size, entry, stop or price'); return done(); }
  if (!pos(o.entry)) { block('format', 'needs an entry price'); return done(); }

  if (c.universe && !c.universe.includes(o.symbol)) block('symbol', `${o.symbol} is not in this month's coin list`);
  if (c.blocked.includes(o.symbol)) block('symbol', `${o.symbol} is blocked in your settings`);
  if (c.market === 'spot' && sd < 0) block('market', 'shorts are not possible on spot');
  if (c.market === 'spot' && o.leverage > 1) block('market', 'leverage is not allowed on spot');
  if (held.some(p => p.symbol === o.symbol)) block('duplicate', `${o.symbol} is already open`);

  // Judge the order at the worse of the planned entry and the live price.
  let ref = o.entry;
  if (o.price !== undefined) {
    if (!pos(o.price) || !ok(o.priceAt)) block('price', 'the live price or its time is not valid');
    else if (now - o.priceAt > c.maxPriceAgeSec * 1000) block('price', `the live price is ${Math.round((now - o.priceAt) / 1000)}s old`);
    else ref = sd > 0 ? Math.max(o.entry, o.price) : Math.min(o.entry, o.price);
  }

  const eq = a.equity, value = o.qty * ref;
  let riskPct = null, heatPct = null;
  if (!pos(o.stop)) block('stop', 'no stop loss');
  else if (sd * (o.entry - o.stop) <= 0) block('stop', 'a LONG needs its stop below the entry, a SHORT above it');
  else if (pos(o.price) && sd * (o.price - o.stop) <= 0) block('stop', 'the live price is already past the stop');
  else {
    const dist = sd * (ref - o.stop);
    riskPct = 100 * o.qty * dist / eq;
    heatPct = 100 * held.reduce((s, p) => s + heatOf(p), 0) / eq + riskPct;
    if (riskPct > c.riskPct * (1 + c.riskTolerance)) block('risk', `loses ${p2(riskPct)} of the account at the stop, limit ${p2(c.riskPct)}`);
    if (heatPct > c.maxHeatPct * (1 + 1e-9)) block('heat', `every stop hitting at once would lose ${p2(heatPct)}, limit ${p2(c.maxHeatPct)}`);
    if (o.margin === 'isolated') {
      if (!(ok(o.leverage) && o.leverage >= 1)) block('liquidation', 'isolated margin needs a leverage of 1 or more');
      else {
        const liq = 1 / o.leverage - c.maintMarginPct / 100;
        if (dist / ref * c.liqBuffer > liq) block('liquidation', `at ${o.leverage}x, liquidation is about ${p2(100 * Math.max(0, liq))} away and the stop is ${p2(100 * dist / ref)} away`);
      }
    }
  }

  const gross = held.reduce((s, p) => s + p.qty * p.mark, 0), slack = 1 + 0.02;  // 2% room for price drift
  if (value > eq * c.maxPositionPct / 100 * slack) block('size', `position is ${p2(100 * value / eq)} of the account, limit ${p2(c.maxPositionPct)}`);
  if (gross + value > eq * c.maxGross * slack) block('exposure', `total exposure would be ${((gross + value) / eq).toFixed(2)}x, limit ${c.maxGross}x`);
  const same = held.filter(p => p.side === o.side).length;
  if (same >= c.maxPerSide) block('count', `${same} ${o.side} trades are already open, limit ${c.maxPerSide}`);

  const day = 100 * (1 - eq / a.dayStartEquity), dd = 100 * (1 - eq / Math.max(a.peakEquity, eq));
  if (day >= c.maxDailyLossPct) block('daily loss', `down ${p2(day)} today, limit ${p2(c.maxDailyLossPct)}`);
  if (dd >= c.maxDrawdownPct) block('drawdown', `down ${p2(dd)} from the peak, limit ${p2(c.maxDrawdownPct)}`);
  return done({ riskPct, heatPct });
}

/** Checks a batch in order, adding each PASS to the open positions, so a group can't get past a limit that each order would pass alone. */
export function checkOrders(orders, account, config = {}, now = Date.now()) {
  const a = { ...account, positions: Array.isArray(account?.positions) ? [...account.positions] : null };
  return orders.map(o => {
    const r = checkOrder(o, a, config, now);
    if (r.verdict === 'PASS' && !o.reduceOnly) a.positions.push({ symbol: o.symbol, side: o.side, qty: o.qty, entry: o.entry, stop: o.stop, mark: o.price ?? o.entry });
    return { order: o, ...r };
  });
}

/** SHA-256 of what is sent to the exchange. Changing any of these fields after a PASS changes it. */
export async function fingerprint(o) {
  const core = JSON.stringify(['symbol', 'side', 'qty', 'entry', 'stop', 'margin', 'leverage', 'reduceOnly'].map(k => o[k] ?? null));
  const h = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(core));
  return [...new Uint8Array(h)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}

/** For a future live bot: call right before sending. Throws unless this exact order passed in the last maxAgeSec. */
export async function assertPassed(order, pass, now = Date.now(), maxAgeSec = 60) {
  if (pass?.verdict !== 'PASS') throw new Error('risk gate: this order did not pass');
  if (!ok(pass.at) || now - pass.at > maxAgeSec * 1000 || pass.at > now) throw new Error('risk gate: the PASS has expired, check again');
  if (pass.fingerprint !== await fingerprint(order)) throw new Error('risk gate: the order changed after it passed');
}

/** checkOrder plus the fingerprint and time that assertPassed needs. */
export async function approve(order, account, config = {}, now = Date.now()) {
  return { ...checkOrder(order, account, config, now), at: now, fingerprint: await fingerprint(order) };
}
