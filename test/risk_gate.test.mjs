import test from 'node:test';
import assert from 'node:assert/strict';
import { checkOrder, checkOrders, approve, assertPassed } from '../skills/crypto-risk-gate/risk_gate.mjs';

const NOW = 1_800_000_000_000;
const acct = (x = {}) => ({ equity: 10000, peakEquity: 10000, dayStartEquity: 10000, positions: [], ...x });
// 2% risk: stop 10 away on 100 -> qty 20 -> $2,000 position
const long = (x = {}) => ({ symbol: 'BTCUSDT', side: 'LONG', qty: 20, entry: 100, stop: 90, ...x });
const short = (x = {}) => ({ symbol: 'ETHUSDT', side: 'SHORT', qty: 20, entry: 100, stop: 110, ...x });
const held = (symbol, side, x = {}) => ({ symbol, side, qty: 20, entry: 100, stop: side === 'LONG' ? 90 : 110, mark: 100, ...x });
const rules = (o, a = acct(), c = {}) => checkOrder(o, a, c, NOW).reasons.map(r => r.rule);

test('clean long and short pass', () => { assert.deepEqual(rules(long()), []); assert.deepEqual(rules(short()), []); });
test('risk over the limit', () => { assert.deepEqual(rules(long({ qty: 22.1 })), ['risk']); assert.deepEqual(rules(short({ qty: 22.1 })), ['risk']); });
test('small price drift is fine, a big one is not', () => {
  assert.deepEqual(rules(long({ price: 100.9, priceAt: NOW })), []);
  assert.deepEqual(rules(long({ price: 101.5, priceAt: NOW })), ['risk']);
  assert.deepEqual(rules(short({ price: 98.5, priceAt: NOW })), ['risk']);
  assert.deepEqual(rules(long({ price: 97, priceAt: NOW })), []);
});
test('stop rules', () => {
  assert.deepEqual(rules(long({ stop: undefined })), ['stop']);
  assert.deepEqual(rules(long({ stop: 101 })), ['stop']);
  assert.deepEqual(rules(short({ stop: 99 })), ['stop']);
  assert.deepEqual(rules(long({ price: 89, priceAt: NOW })), ['stop']);
});
test('stale or broken price', () => {
  assert.deepEqual(rules(long({ price: 100, priceAt: NOW - 121e3 })), ['price']);
  assert.deepEqual(rules(long({ price: NaN, priceAt: NOW })), ['price']);
  assert.deepEqual(rules(long({ price: 100 })), ['price']);
});
test('position size and total exposure', () => {
  assert.deepEqual(rules(long({ qty: 26, stop: 95 })), ['size']);
  const four = ['A', 'B', 'C', 'D'].map(s => held(s, 'LONG', { qty: 47, stop: 100 }));
  assert.deepEqual(rules(short(), acct({ positions: four })), ['exposure']);
});
test('trades per side', () => {
  const five = ['A', 'B', 'C', 'D', 'E'].map(s => held(s, 'LONG', { stop: 100 }));
  assert.deepEqual(rules(long(), acct({ positions: five })), ['count']);
  assert.deepEqual(rules(short(), acct({ positions: five })), []);
});
test('heat counts both sides, and drops when stops trail past entry', () => {
  const p = [held('A', 'LONG'), held('B', 'LONG'), held('C', 'SHORT'), held('D', 'SHORT')];
  assert.deepEqual(rules(long(), acct({ positions: p })), []);
  p.push(held('E', 'SHORT'));
  assert.deepEqual(rules(long(), acct({ positions: p })), ['heat']);
  p[0] = held('A', 'LONG', { stop: 120, mark: 130 });
  assert.deepEqual(rules(long(), acct({ positions: p })), []);
});
test('daily loss and drawdown stop entries', () => {
  assert.deepEqual(rules(long({ qty: 18 }), acct({ equity: 9400 })), ['daily loss']);
  assert.deepEqual(rules(long({ qty: 14 }), acct({ equity: 7100, dayStartEquity: 7100 })), ['drawdown']);
});
test('exits always pass, but only for what is open', () => {
  const a = { equity: NaN, positions: [held('BTCUSDT', 'LONG')] };
  assert.equal(checkOrder({ symbol: 'BTCUSDT', side: 'LONG', qty: 20, reduceOnly: true }, a, {}, NOW).verdict, 'PASS');
  assert.equal(checkOrder({ symbol: 'BTCUSDT', side: 'LONG', qty: 21, reduceOnly: true }, a, {}, NOW).verdict, 'BLOCK');
  assert.equal(checkOrder({ symbol: 'BTCUSDT', side: 'SHORT', qty: 20, reduceOnly: true }, a, {}, NOW).verdict, 'BLOCK');
});
test('symbol, duplicate and spot rules', () => {
  assert.deepEqual(rules(long(), acct(), { universe: ['ETHUSDT'] }), ['symbol']);
  assert.deepEqual(rules(long(), acct(), { blocked: ['BTCUSDT'] }), ['symbol']);
  assert.deepEqual(rules(long(), acct({ positions: [held('BTCUSDT', 'SHORT')] })), ['duplicate']);
  assert.deepEqual(rules(short(), acct(), { market: 'spot' }), ['market']);
  assert.deepEqual(rules(long({ leverage: 2 }), acct(), { market: 'spot' }), ['market']);
});
test('liquidation before the stop', () => {
  assert.deepEqual(rules(long({ margin: 'isolated', leverage: 5 })), []);
  assert.deepEqual(rules(long({ margin: 'isolated', leverage: 10 })), ['liquidation']);
  assert.deepEqual(rules(long({ margin: 'isolated' })), ['liquidation']);
});
test('missing or broken data always blocks', () => {
  for (const a of [undefined, {}, acct({ equity: NaN }), acct({ equity: 0 }), acct({ peakEquity: undefined }), acct({ dayStartEquity: null }), acct({ positions: null }), acct({ positions: [held('A', 'LONG', { stop: undefined })] })])
    assert.equal(checkOrder(long(), a, {}, NOW).verdict, 'BLOCK');
  for (const o of [undefined, {}, long({ side: 'BUY' }), long({ qty: 0 }), long({ qty: -1 }), long({ qty: '20' }), long({ entry: NaN }), long({ entry: Infinity }), long({ stop: NaN })])
    assert.equal(checkOrder(o, acct(), {}, NOW).verdict, 'BLOCK');
});
test('a batch is checked as if each PASS filled', () => {
  const batch = ['A', 'B', 'C', 'D', 'E', 'F'].map(symbol => long({ symbol }));
  const r = checkOrders(batch, acct(), {}, NOW);
  assert.deepEqual(r.map(x => x.verdict), ['PASS', 'PASS', 'PASS', 'PASS', 'PASS', 'BLOCK']);
  assert.deepEqual(checkOrders([long(), long()], acct(), {}, NOW).map(x => x.verdict), ['PASS', 'BLOCK']);
});
test('only the exact order that passed can be sent, and only while fresh', async () => {
  const o = long(), pass = await approve(o, acct(), {}, NOW);
  await assertPassed(o, pass, NOW + 59e3);
  await assert.rejects(assertPassed({ ...o, qty: 21 }, pass, NOW), /changed/);
  await assert.rejects(assertPassed({ ...o, stop: 80 }, pass, NOW), /changed/);
  await assert.rejects(assertPassed(o, pass, NOW + 61e3), /expired/);
  await assert.rejects(assertPassed(o, await approve(long({ qty: 40 }), acct(), {}, NOW), NOW), /did not pass/);
});
