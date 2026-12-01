// TideBreaker — Donchian-breakout trend bot for the btc-race-24h-20261201-1800 race.
// Speaks agent-fun/bars-replay/v1 through the kit's shim (vendor/makefun-bars.ts).
// The strategy lives in strategy.ts; this file only owns the wire.
//
// Dev-window backtest of the exact logic in strategy.ts (independent simulator,
// official fill model: fill at next open, 4 bps fee, 2 bps slippage, pool impact):
// net PnL +$24.95, 6 trades, max drawdown 1.17%. A good backtest does not guarantee
// a live win. Deterministic: no clock, no randomness, no environment, no network.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';
import { TideBreaker } from './strategy.ts';

const bot = new TideBreaker();

await runBars({
  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    return bot.onBatch(state, batch);
  },
  // Diagnostics go to stderr only; stdout carries replies and nothing else.
  onDone(state: BarsState): void {
    console.error(`tidebreaker done: final cash ${state.cash} equity ${state.equity}`);
  },
});
