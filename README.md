# TideBreaker — BTC trading bot for make.fun

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/zavonlame/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/zavonlame/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

Entry for [Race a BTC trading bot live for 24 hours](https://make.fun/c/btc-race-24h-20261201-1800) ($100, 50 paid places, 1st $20). The bot trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute on-chain bars, starting with $1,000 of paper money.

## Strategy — Donchian-breakout trend following

BTC's 1-minute closes on this pool carry positive autocorrelation (lag-1 +0.12 on the
dev window), so chasing dips loses and riding multi-hour breakouts wins. TideBreaker:

- Sits in cash until the close breaks above the highest close of the last **120 bars**, then buys with all its cash.
- Sells when the close falls below the lowest close of the last **60 bars**.
- Waits **60 bars** after an exit before re-entering (whipsaw guard).
- Carries a **250 bps trailing stop** from the position's peak as a crash guard for the unseen race window (it never fired on the dev window).

The whole parameter band is positive on the dev window (breakout lookbacks 120–240
with exit lookback = half all make money), so the edge is the breakout family, not
one lucky parameter point. Deterministic: no clock, no randomness, no environment,
no network. Resolves paths via `import.meta.url` only.

## Dev-window result (official `grade-local`, `--driver process`)

| Metric | Value |
|---|---|
| Net PnL | **+$24.94 USDC** (return +2.49%) |
| Trades | 6 (win rate 1.000) |
| Max drawdown | 1.17% |
| Fees | $2.44 (net PnL at 2x fees: +$22.49) |
| Guardrails | met (trades ok, drawdown ok) |
| Determinism | L1 regrade reproduced byte for byte |

The dev gate needs net PnL above $0 — this entry passes it. A good backtest does
not guarantee a live win: the race window is 24 hours of prices nobody has seen.

## Files

- `main.ts` — entrypoint; speaks `agent-fun/bars-replay/v1` through the kit shim.
- `strategy.ts` — the TideBreaker logic (own work, written in two passes).
- `vendor/makefun-bars.ts` — byte-for-byte copy of the kit's SDK shim.
- `LICENSE` — MIT.

Built with Muse for [make.fun](https://make.fun).
