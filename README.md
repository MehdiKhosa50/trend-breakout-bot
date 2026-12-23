# Trend Breakout Bot

A crypto trend-following bot that trades **on paper only**, with a risk gate that checks every order before it is placed.

It did well in a backtest. That doesn't prove it makes money, so it is now trading on paper in public. **[See the live paper record](paper/README.md)**, which started on 23 December 2026 at $10,000 per account and updates every 4 hours.

## Backtest

![Backtest growth of $1 for v1, v2 and holding Bitcoin](results/equity.svg)

Return per year, with the worst drop in brackets, after 0.1% fees per side:

| Period | v1: long only, 1% risk | v2: long + short, 2% risk | Holding BTC |
|---|---|---|---|
| 2018-2022, used to choose the rules | 31.5% (24.7%) | 67.9% (29.0%) | 3.8% (81.4%) |
| 2023-Mar 2025, used to check them | 44.6% (20.5%) | 36.3% (27.2%) | 104.4% (30.0%) |
| **Apr 2025-Dec 2026, held back** | **16.3% (16.1%)** | **45.8% (23.2%)** | **-27.6% (66.3%)** |
| All | 31.5% (24.7%) | 55.1% (29.0%) | 14.8% (81.4%) |
| Trades, share that won | 529, 40% | 752, 42% | |
| Worst month | -14.0% | -17.1% | -37.3% |

### How unseen is the held-back data?

- **v1 is a clean test.** The rules were fixed first, then run once on the held-back period.
- **v2 is weaker evidence.** Its rules were chosen on older data, but only after I had already looked at the held-back period once.
- I tried nearly 200 variants along the way. The more you try, the more likely one looks good by luck.

Only the paper record is truly unseen, for both versions.

### What the backtest gets wrong

- **Slippage is not modelled.** At 0.25% cost per side instead of 0.1%, v1 makes 29.7% a year and v2 makes 50.2%.
- **Funding is a guess.** v2 longs pay a flat 11% a year. Shorts pay and receive nothing.
- **Early shorts are partly theoretical.** Most coins had no futures in 2018-2019.
- **A few big trends make most of the money.** Only 39% of v1's months and 61% of v2's were positive.

Rerun it yourself with `node backtest.mjs`. The full numbers are in [results/backtest.json](results/backtest.json).

## What would count as failure

The first review is at the end of March 2027. If v1 falls more than 25% or v2 more than 29% from its peak, that is worse than anything in the backtest and I will treat the strategy as failed. The record stays up either way.

## Rules

4-hour candles, on the 10 USDT coins with the most Binance volume in the 30 days before each month. Delisted coins are included in the backtest.

1. **Enter** when a candle closes above the 20-day high. v2 also shorts a close below the 20-day low.
2. **Stop** 2.5 daily ATRs from the entry.
3. **Exit** when price touches the trailing stop, which follows the 10-day low (10-day high for shorts). There is no profit target.
4. **Size** so the stop loses 1% of the account (v1) or 2% (v2), with at most 25% of the account in one coin.
5. v2 holds at most 5 longs and 5 shorts, because coins tend to move together.

## Risk gate

[`skills/crypto-risk-gate`](skills/crypto-risk-gate) answers PASS or BLOCK for each order, with the reason. It works on its own in any JavaScript bot, or as a Claude skill.

It blocks an entry that has no stop, risks too much, adds too much to total risk, comes after a bad day or a deep drawdown, uses an old price, or would be liquidated before its stop. Exits are never blocked by a limit. If an order changes after it passed, the PASS no longer counts.

**It is a safety net, not a source of profit.** On v2 it blocked 95 entries in nine years and the return barely moved (55.5% a year against 55.1%). It also doesn't close open trades, so a bad day can still hurt.

Try it:

```bash
cd skills/crypto-risk-gate
node check.mjs example/orders.json example/account.json
```

To use it as a skill in Claude Code, copy the folder:

```bash
cp -r skills/crypto-risk-gate ~/.claude/skills/
```

## Run it

You need Node 18 or newer. There is nothing to install and no API key.

```bash
git clone https://github.com/MehdiKhosa50/trend-breakout-bot.git
cd trend-breakout-bot
node --test           # tests, including one that fails if the strategy ever looks ahead
node paper_bot.mjs    # the paper accounts right now
node backtest.mjs     # downloads the history and reruns the backtest
```

| Path | What it does |
|---|---|
| `src/strategy.mjs` | the rules and the simulator, shared by the backtest and the paper bot |
| `src/binance.mjs` | public price data and the monthly coin list |
| `skills/crypto-risk-gate/` | the risk gate, its command line and the Claude skill |
| `paper/` | the public record, committed by GitHub Actions after each 4-hour candle |

## Not financial advice

This is an experiment. Backtests and paper trades are not real results, and most people who trade crypto lose money. The bot can't place real orders. If you connect it to an exchange, the losses are yours.

MIT licensed. Built by [Muntazir Mehdi](https://mehdikhosa.com/work).
