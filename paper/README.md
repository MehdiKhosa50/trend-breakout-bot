# Paper record

Started 2026-12-23 12:00 UTC with $10,000 per account. Simulated trades on live Binance prices, no real money.

**Last candle: 2026-12-31 04:00 UTC**

| Account | Balance | Return | Closed trades | Won | Open | Blocked by gate |
|---|---|---|---|---|---|---|
| v1: long only, 1% risk | $10124.34 | +1.24% | 0 | 0 | 4 | - |
| v1 + gate | $10124.34 | +1.24% | 0 | 0 | 4 | 0 |
| v2: long + short, 2% risk | $10241.62 | +2.42% | 0 | 0 | 4 | - |
| v2 + gate | $10241.62 | +2.42% | 0 | 0 | 4 | 0 |
| Holding BTC | $10824.56 | +8.25% | | | | |

## New signals

| Account | Trade | Entry | Stop | Size | Gate |
|---|---|---|---|---|---|
| v1: long only, 1% risk | LONG BTCUSDT | 51128.1 | 44642.2 | 7.9% | NO GATE |
| v1: long only, 1% risk | LONG BNBUSDT | 476.7 | 424.946 | 9.2% | NO GATE |
| v1 + gate | LONG BTCUSDT | 51128.1 | 44642.2 | 7.9% | PASS |
| v1 + gate | LONG BNBUSDT | 476.7 | 424.946 | 9.2% | PASS |
| v2: long + short, 2% risk | LONG BTCUSDT | 51128.1 | 44642.2 | 15.8% | NO GATE |
| v2 + gate | LONG BTCUSDT | 51128.1 | 44642.2 | 15.8% | PASS |

## Open trades

| Account | Trade | Since (UTC) | Entry | Stop now | Price | PnL $ |
|---|---|---|---|---|---|---|
| v1: long only, 1% risk | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 63.43 | 69.52 | -8 |
| v1: long only, 1% risk | LONG ETHUSDT | 2026-12-25 12:00 | 1610.18 | 1446.31 | 1645.05 | 14 |
| v1: long only, 1% risk | LONG UNIUSDT | 2026-12-27 12:00 | 4.658 | 4.163 | 5.029 | 44 |
| v1: long only, 1% risk | LONG ZECUSDT | 2026-12-29 16:00 | 849.7 | 648.289 | 1001.5 | 75 |
| v1 + gate | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 63.43 | 69.52 | -8 |
| v1 + gate | LONG ETHUSDT | 2026-12-25 12:00 | 1610.18 | 1446.31 | 1645.05 | 14 |
| v1 + gate | LONG UNIUSDT | 2026-12-27 12:00 | 4.658 | 4.163 | 5.029 | 44 |
| v1 + gate | LONG ZECUSDT | 2026-12-29 16:00 | 849.7 | 648.289 | 1001.5 | 75 |
| v2: long + short, 2% risk | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 63.43 | 69.52 | -18 |
| v2: long + short, 2% risk | LONG ETHUSDT | 2026-12-25 12:00 | 1610.18 | 1446.31 | 1645.05 | 26 |
| v2: long + short, 2% risk | LONG UNIUSDT | 2026-12-27 12:00 | 4.658 | 4.163 | 5.029 | 86 |
| v2: long + short, 2% risk | LONG ZECUSDT | 2026-12-29 16:00 | 849.7 | 648.289 | 1001.5 | 148 |
| v2 + gate | LONG HYPEUSDT | 2026-12-25 00:00 | 70.39 | 63.43 | 69.52 | -18 |
| v2 + gate | LONG ETHUSDT | 2026-12-25 12:00 | 1610.18 | 1446.31 | 1645.05 | 26 |
| v2 + gate | LONG UNIUSDT | 2026-12-27 12:00 | 4.658 | 4.163 | 5.029 | 86 |
| v2 + gate | LONG ZECUSDT | 2026-12-29 16:00 | 849.7 | 648.289 | 1001.5 | 148 |

Coins this month: BTC, ETH, SOL, ZEC, XRP, BNB, NEAR, PEPE, HYPE, UNI

Every closed trade is in [trades.csv](trades.csv) and the balance history is in [equity.csv](equity.csv). The commit history shows when each update was made.
