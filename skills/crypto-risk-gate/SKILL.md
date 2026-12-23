---
name: crypto-risk-gate
description: Checks a planned crypto trade, long or short, against fixed risk limits and answers PASS or BLOCK with the reason. Use when the user is about to enter a crypto trade, asks if a position size, stop or leverage is safe, or wants a risk check added to a trading bot. It never places orders and does not predict prices.
---

# Crypto risk gate

Run the script. Do not judge the trade by feel or do the sums yourself.

```bash
node check.mjs orders.json account.json [limits.json]
```

It needs Node 18 or newer and nothing else. `example/` has working input files.

## 1. Collect the numbers

Order: `symbol`, `side` (LONG or SHORT), `qty` in coins, `entry`, `stop`. Add `margin` and `leverage` when the trade uses isolated margin. Add `price` and `"priceAt": "now"` if you just read a live price.

Account: `equity`, `peakEquity` (highest balance so far), `dayStartEquity` (balance at 00:00 UTC), and `positions`, each with `symbol`, `side`, `qty`, `entry`, `stop`, `mark`.

Ask the user for whatever is missing. Never fill in a stop, a balance or an open position yourself. If they have no open positions, use an empty list.

## 2. Limits

Without `limits.json` the defaults apply. The user can change any of them.

| Setting | Default | Blocks when |
|---|---|---|
| `riskPct` | 2 | the stop would lose more than this % of the account (10% leeway for price moves) |
| `maxHeatPct` | 10 | all stops hitting together would lose more than this % |
| `maxPositionPct` | 25 | one position is bigger than this % of the account |
| `maxGross` | 2 | all positions together are bigger than this many times the account |
| `maxPerSide` | 5 | this many longs, or shorts, are already open |
| `maxDailyLossPct` | 6 | the account is already down this % today |
| `maxDrawdownPct` | 29 | the account is down this % from its peak |
| `market` | futures | set to `spot` to block shorts and leverage |
| `universe`, `blocked` | none | the coin is not on your list, or is on your banned list |

It also blocks a missing or wrong-side stop, a coin that is already open, an old price, and an isolated position that would be liquidated before its stop.

## 3. Answer

Give the verdict first, then every reason exactly as printed. For a BLOCK, say which number would have to change. Do not lower the risk check or change a limit to turn a BLOCK into a PASS unless the user asks for that limit to change.

A PASS means the trade fits the limits. It does not mean the trade is good, so never present it as advice to buy or sell.

## In a bot

```js
import { approve, assertPassed } from './risk_gate.mjs';

const pass = await approve(order, account, limits);
if (pass.verdict === 'PASS') {
  await assertPassed(order, pass);   // throws if the order changed or the PASS is over 60 seconds old
  await exchange.send(order);        // your own code
}
```

Closing orders carry `reduceOnly: true`. No limit can block them.
