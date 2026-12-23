#!/usr/bin/env node
// node paper_bot.mjs            prints the paper accounts
// node paper_bot.mjs --record   also updates the public record in paper/
// It reads public prices only. It can't place a real order.
import fs from 'node:fs';
import { runPaper, START } from './src/paper.mjs';
import { side } from './src/strategy.mjs';

const at = f => new URL('./paper/' + f, import.meta.url), record = process.argv.includes('--record');
const read = f => { try { return fs.readFileSync(at(f), 'utf8'); } catch { return null; } };
const utc = t => new Date(t).toISOString().slice(0, 16).replace('T', ' '), n = x => +x.toPrecision(6), usd = x => '$' + x.toFixed(2), pct = x => (x >= 0 ? '+' : '') + x.toFixed(2) + '%';

const months = JSON.parse(read('coins.json') ?? '{}');
const r = await runPaper(months);
const signals = [];
for (const v of r.versions) for (const { order: o, verdict, reasons } of v.orders)
  signals.push(`| ${v.name} | ${o.side} ${o.symbol} | ${n(o.entry)} | ${n(o.stop)} | ${(100 * o.qty * o.entry / v.eq).toFixed(1)}% | ${verdict}${reasons.length ? ': ' + reasons.map(x => x.text).join('; ') : ''} |`);
const open = r.versions.flatMap(v => v.open.map(p => `| ${v.name} | ${side(p.sd)} ${p.k} | ${utc(p.t)} | ${n(p.e)} | ${n(p.st)} | ${n(p.m)} | ${p.pnl.toFixed(0)} |`));
const status = `# Paper record

Started ${utc(START)} UTC with $10,000 per account. Simulated trades on live Binance prices, no real money.

**Last candle: ${utc(r.closedAt)} UTC**

| Account | Balance | Return | Closed trades | Won | Open | Blocked by gate |
|---|---|---|---|---|---|---|
${r.versions.map(v => `| ${v.name} | ${usd(v.eq)} | ${pct(v.eq / 100 - 100)} | ${v.closed.length} | ${v.closed.filter(c => c.pnl > 0).length} | ${v.open.length} | ${v.id.endsWith('gate') ? v.blocked.length : '-'} |`).join('\n')}
| Holding BTC | ${usd(r.btc)} | ${pct(r.btc / 100 - 100)} | | | | |

## New signals
${signals.length ? '\n| Account | Trade | Entry | Stop | Size | Gate |\n|---|---|---|---|---|---|\n' + signals.join('\n') : '\nNone on this candle.'}

## Open trades
${open.length ? '\n| Account | Trade | Since (UTC) | Entry | Stop now | Price | PnL $ |\n|---|---|---|---|---|---|---|\n' + open.join('\n') : '\nNone.'}

Coins this month: ${r.coins.map(s => s.replace('USDT', '')).join(', ')}

Every closed trade is in [trades.csv](trades.csv) and the balance history is in [equity.csv](equity.csv). The commit history shows when each update was made.
`;
console.log(status);

if (record) {
  fs.mkdirSync(at(''), { recursive: true });
  fs.writeFileSync(at('coins.json'), JSON.stringify(months, null, 2) + '\n');
  fs.writeFileSync(at('README.md'), status);
  fs.writeFileSync(at('trades.csv'), 'account,coin,side,opened_utc,entry,closed_utc,exit,result_pct_of_account\n' + r.versions.flatMap(v => v.closed.map(c => [v.id, c.coin, c.side, utc(c.in), n(c.entry), utc(c.out), n(c.exit), c.pct.toFixed(3)].join(',') + '\n')).join(''));
  const old = read('equity.csv') ?? 'candle_utc,' + r.versions.map(v => v.id).join(',') + ',btc\n';
  if (!old.includes('\n' + utc(r.closedAt) + ','))
    fs.writeFileSync(at('equity.csv'), old + [utc(r.closedAt), ...r.versions.map(v => v.eq.toFixed(2)), r.btc.toFixed(2)].join(',') + '\n');
}
