#!/usr/bin/env node
// node check.mjs orders.json account.json [limits.json]   exit code 0 = every order passed, 1 = something was blocked, 2 = bad input
import fs from 'node:fs';
import { checkOrders } from './risk_gate.mjs';

const [ordersFile, accountFile, limitsFile] = process.argv.slice(2);
try {
  if (!accountFile) throw new Error('usage: node check.mjs orders.json account.json [limits.json]');
  const read = f => JSON.parse(fs.readFileSync(f, 'utf8')), now = Date.now();
  const orders = [read(ordersFile)].flat().map(o => o.priceAt === 'now' ? { ...o, priceAt: now } : o);
  if (!orders.length) throw new Error('no orders in ' + ordersFile);
  const out = checkOrders(orders, read(accountFile), limitsFile ? read(limitsFile) : {}, now);
  for (const { order: o, verdict, reasons, riskPct } of out) {
    console.log(`${verdict}  ${o?.side} ${o?.symbol}${riskPct ? `  loses ${riskPct.toFixed(2)}% of the account at the stop` : ''}`);
    for (const r of reasons) console.log(`       ${r.rule}: ${r.text}`);
  }
  process.exitCode = out.every(r => r.verdict === 'PASS') ? 0 : 1;
} catch (e) { console.error('risk gate: ' + e.message); process.exitCode = 2; }
