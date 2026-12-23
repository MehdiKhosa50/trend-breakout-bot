import test from 'node:test';
import assert from 'node:assert/strict';
import { VERSIONS, prepare, replay, H4, DAY } from '../src/strategy.mjs';
import { pickTop } from '../src/binance.mjs';

// Repeatable random prices for 10 made-up coins that partly move together.
function market(seed, n = 2500) {
  let s = seed; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const common = Array.from({ length: n }, (_, i) => g() * 0.012 + 0.0015 * Math.sin(i / 200)), raw = {};
  for (let c = 0; c < 10; c++) {
    let p = 100;
    raw['C' + c] = common.map((m, i) => { const o = p, cl = o * Math.exp(m + g() * 0.014); p = cl; return { t: i * H4, o, h: Math.max(o, cl) * 1.004, l: Math.min(o, cl) * 0.996, c: cl }; });
  }
  return raw;
}
const run = (raw, v, last) => replay(Object.fromEntries(Object.entries(raw).map(([k, b]) => [k, prepare(b.map(x => ({ ...x })))])), () => Object.keys(raw), v, last, { start: 200 * H4, cash: 10000, fee: 0.001 });

test('no look-ahead: changing later candles never changes earlier trades', () => {
  for (const v of VERSIONS) {
    const raw = market(5), cut = 1500 * H4;
    const changed = Object.fromEntries(Object.entries(raw).map(([k, b]) => [k, b.map(x => x.t > cut ? { ...x, o: x.o * 3, h: x.h * 3, l: x.l * 3, c: x.c * 3 } : x)]));
    const before = r => JSON.stringify(r.closed.filter(c => c.out <= cut)), a = run(raw, v, 2499 * H4), b = run(changed, v, 2499 * H4);
    assert.ok(a.closed.some(c => c.out <= cut));
    assert.equal(before(a), before(b));
  }
});

test('a signal is filled at the next candle\'s open, and a stop gap is filled at the worse price', () => {
  const raw = market(9);
  for (const c of run(raw, VERSIONS[2], 2499 * H4).closed) {
    const bars = raw[c.coin], i = c.in / H4, x = bars[c.out / H4], prev = bars.slice(i - 121, i - 1);
    assert.equal(c.entry, bars[i].o);
    if (c.side === 'LONG') assert.ok(bars[i - 1].c > Math.max(...prev.map(b => b.h)) && c.exit <= x.o);
    else assert.ok(bars[i - 1].c < Math.min(...prev.map(b => b.l)) && c.exit >= x.o);
  }
});

test('the monthly coin list ignores everything from the month start on', () => {
  const m0 = 100 * DAY, coin = (vol, jump = 1) => Array.from({ length: 120 }, (_, i) => ({ t: i * DAY, c: 100 + 5 * Math.sin(i), q: i < 100 ? vol : vol * jump }));
  const daily = { AUSDT: coin(10), BUSDT: coin(5, 1000), CUSDT: coin(7) };
  assert.deepEqual(pickTop(daily, () => 0, m0), ['AUSDT', 'CUSDT', 'BUSDT']);
});
