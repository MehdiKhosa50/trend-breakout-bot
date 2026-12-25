# Paper record

Started 2026-12-23 12:00 UTC with $10,000 per account. Simulated trades on live Binance prices, no real money.

**Last candle: 2026-12-25 12:00 UTC**

| Account | Balance | Return | Closed trades | Won | Open | Blocked by gate |
|---|---|---|---|---|---|---|
| v1: long only, 1% risk | $9995.83 | -0.04% | 0 | 0 | 1 | - |
| v1 + gate | $9995.83 | -0.04% | 0 | 0 | 1 | 0 |
| v2: long + short, 2% risk | $9991.48 | -0.09% | 0 | 0 | 1 | - |
| v2 + gate | $9991.48 | -0.09% | 0 | 0 | 1 | 0 |
| Holding BTC | $10658.38 | +6.58% | | | | |

## New signals

| Account | Trade | Entry | Stop | Size | Gate |
|---|---|---|---|---|---|
| v1: long only, 1% risk | LONG ETHUSDT | 1610.18 | 1373.71 | 6.8% | NO GATE |
| v1 + gate | LONG ETHUSDT | 1610.18 | 1373.71 | 6.8% | PASS |
| v2: long + short, 2% risk | LONG ETHUSDT | 1610.18 | 1373.71 | 13.6% | NO GATE |
| v2 + gate | LONG ETHUSDT | 1610.18 | 1373.71 | 13.6% | PASS |

## Open trades

| Account | Trade | Since (UTC) | Entry | Stop now | Price | PnL $ |
|---|---|---|---|---|---|---|
| v1: long only, 1% risk | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 60.71 | 69.96 | -4 |
| v1 + gate | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 60.71 | 69.96 | -4 |
| v2: long + short, 2% risk | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 60.71 | 69.96 | -9 |
| v2 + gate | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 60.71 | 69.96 | -9 |

Coins this month: BTC, ETH, SOL, ZEC, XRP, BNB, NEAR, PEPE, HYPE, UNI

Every closed trade is in [trades.csv](trades.csv) and the balance history is in [equity.csv](equity.csv). The commit history shows when each update was made.
