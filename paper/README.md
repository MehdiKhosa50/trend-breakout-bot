# Paper record

Started 2026-12-23 12:00 UTC with $10,000 per account. Simulated trades on live Binance prices, no real money.

**Last candle: 2026-12-27 12:00 UTC**

| Account | Balance | Return | Closed trades | Won | Open | Blocked by gate |
|---|---|---|---|---|---|---|
| v1: long only, 1% risk | $9983.53 | -0.16% | 0 | 0 | 2 | - |
| v1 + gate | $9983.53 | -0.16% | 0 | 0 | 2 | 0 |
| v2: long + short, 2% risk | $9965.38 | -0.35% | 0 | 0 | 2 | - |
| v2 + gate | $9965.38 | -0.35% | 0 | 0 | 2 | 0 |
| Holding BTC | $10589.50 | +5.89% | | | | |

## New signals

| Account | Trade | Entry | Stop | Size | Gate |
|---|---|---|---|---|---|
| v1: long only, 1% risk | LONG UNIUSDT | 4.658 | 3.81888 | 5.6% | NO GATE |
| v1 + gate | LONG UNIUSDT | 4.658 | 3.81888 | 5.6% | PASS |
| v2: long + short, 2% risk | LONG UNIUSDT | 4.658 | 3.81888 | 11.1% | NO GATE |
| v2 + gate | LONG UNIUSDT | 4.658 | 3.81888 | 11.1% | PASS |

## Open trades

| Account | Trade | Since (UTC) | Entry | Stop now | Price | PnL $ |
|---|---|---|---|---|---|---|
| v1: long only, 1% risk | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 62.22 | 69.16 | -11 |
| v1: long only, 1% risk | LONG ETHUSDT | 2026-12-25 12:00 | 1610.18 | 1415.08 | 1598.48 | -6 |
| v1 + gate | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 62.22 | 69.16 | -11 |
| v1 + gate | LONG ETHUSDT | 2026-12-25 12:00 | 1610.18 | 1415.08 | 1598.48 | -6 |
| v2: long + short, 2% risk | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 62.22 | 69.16 | -23 |
| v2: long + short, 2% risk | LONG ETHUSDT | 2026-12-25 12:00 | 1610.18 | 1415.08 | 1598.48 | -12 |
| v2 + gate | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 62.22 | 69.16 | -23 |
| v2 + gate | LONG ETHUSDT | 2026-12-25 12:00 | 1610.18 | 1415.08 | 1598.48 | -12 |

Coins this month: BTC, ETH, SOL, ZEC, XRP, BNB, NEAR, PEPE, HYPE, UNI

Every closed trade is in [trades.csv](trades.csv) and the balance history is in [equity.csv](equity.csv). The commit history shows when each update was made.
