#!/usr/bin/env node
// node backtest.mjs   downloads the history from Binance (a few minutes), then writes results/backtest.json and results/equity.svg
import fs from 'node:fs';
import { loadHistory, backtest } from './src/backtest.mjs';
import { VERSIONS } from './src/strategy.mjs';
import { chart } from './src/chart.mjs';

const at = f => new URL('./results/' + f, import.meta.url), log = m => console.log(m);
const history = await loadHistory(log);
const result = backtest(history);
result.higherCosts = Object.fromEntries(Object.entries(backtest(history, { fee: 0.0025, versions: VERSIONS.filter(v => !v.gate) }).versions).map(([k, v]) => [k, v.periods]));
fs.mkdirSync(at(''), { recursive: true });
fs.writeFileSync(at('backtest.json'), JSON.stringify(result, null, 1) + '\n');
fs.writeFileSync(at('equity.svg'), chart(result));
for (const v of [...Object.values(result.versions), result.btc]) { console.log('\n' + v.name); console.table(v.periods); }
