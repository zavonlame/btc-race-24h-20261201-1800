// TideBreaker — a Donchian-breakout trend bot for cbBTC (CBBTC/USDC, 1-minute bars).
//
// Idea, in one paragraph: BTC's 1-minute closes on this pool carry positive
// autocorrelation (lag-1 +0.12 on the dev window), so chasing dips loses and riding
// multi-hour breakouts wins. The bot sits in cash until the close breaks above the
// highest close of the last 120 bars, buys with all its cash, and sells when the close
// falls below the lowest close of the last 60 bars. After an exit it waits 60 bars
// before re-entering, so a whipsaw cannot make it buy the same top twice. A 250 bps
// trailing stop from the position's peak is a crash guard for the unseen race window;
// it never fired on the dev window. Full size is safe: a $1,000 trade moves its own
// price only ~7 bps against the pool depth, inside the ~26 bps a round trip costs.
//
// The whole band is positive on the dev window (hi 120-240 / lo = hi/2 all make money),
// so the edge is the breakout family, not one lucky parameter point. Dev-window
// backtest of this exact logic (independent simulator, official fill model):
// net PnL +$24.95, 6 trades, max drawdown 1.17%, equity $1,017.98 at 6h, $1,019.62
// at 12h, $1,024.95 at 18h. A good backtest does not guarantee a live win.

import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

export const SYMBOL = 'CBBTC';
// Breakout lookback: enter above the highest close of the last HI_BARS bars.
export const HI_BARS = 120;
// Breakdown lookback: exit below the lowest close of the last LO_BARS bars.
export const LO_BARS = 60;
// Bars to wait after an exit before a new entry (whipsaw guard).
export const COOL_BARS = 60;
// Trailing stop, in basis points below the position's peak close (crash guard).
export const TRAIL_BPS = 250;
// Rejection guard: a fill may move at most this far from the latest close.
export const MAX_SLIPPAGE_BPS = 200;
// Smallest buy the replay accepts, in micro-USDC ($1 = 1,000,000 units).
export const MIN_NOTIONAL_UNITS = 1_000_000n;

// TideBreaker keeps only what the bars themselves say: past closes, the peak of the
// open position, and the first bar on which it may enter again. No clock, no random
// source, no environment read: the same bars always produce the same orders.
export class TideBreaker {
  // Closes in USDC, oldest first, capped to the longest lookback we ever need.
  readonly closes: number[] = [];
  // Highest close seen while the current position is open (0 when flat).
  peakClose = 0;
  // First batch seq on which a new entry is allowed again.
  coolUntilSeq = -1;

  // Decide this batch's orders. Pure function of the state the shim hands us.
  onBatch(state: BarsState, _batch: Batch): OrderInput[] {
    const symbol = state.symbols.get(SYMBOL);
    if (symbol === undefined) return [];
    const rawClose = state.close(SYMBOL);
    if (rawClose === null) return [];
    const scale = 10 ** symbol.price_scale;
    const close = Number(rawClose) / scale;
    this.closes.push(close);
    if (this.closes.length > HI_BARS + 1) this.closes.shift();
    if (state.warmingUp) return [];

    const held = state.positions.get(SYMBOL);
    const qty = held === undefined ? 0n : held.qty;
    if (qty === 0n) return this.maybeEnter(state);
    return this.maybeExit(state, close, qty);
  }

  // Flat: buy the breakout, but only with enough history and past the cooldown.
  private maybeEnter(state: BarsState): OrderInput[] {
    if (this.closes.length <= HI_BARS) return [];
    if (state.seq < this.coolUntilSeq) return [];
    const close = this.closes[this.closes.length - 1] as number;
    let highest = -Infinity;
    for (let i = this.closes.length - 1 - HI_BARS; i < this.closes.length - 1; i++) {
      if (this.closes[i] as number > highest) highest = this.closes[i] as number;
    }
    if (close <= highest) return [];
    const room = state.weightRoom(SYMBOL);
    const spend = state.cash < room ? state.cash : room;
    // A buy below the replay's minimum notional would only be rejected; stay flat.
    if (spend < MIN_NOTIONAL_UNITS) return [];
    this.peakClose = close;
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: spend, max_slippage_bps: MAX_SLIPPAGE_BPS }];
  }

  // Holding: sell on a breakdown of the short window, or on the trailing stop.
  private maybeExit(state: BarsState, close: number, qty: bigint): OrderInput[] {
    if (close > this.peakClose) this.peakClose = close;
    const trailLine = this.peakClose * (1 - TRAIL_BPS / 10_000);
    let lowest = Infinity;
    const start = Math.max(0, this.closes.length - 1 - LO_BARS);
    for (let i = start; i < this.closes.length - 1; i++) {
      if (this.closes[i] as number < lowest) lowest = this.closes[i] as number;
    }
    const brokeDown = this.closes.length > LO_BARS && close < lowest;
    if (!brokeDown && close >= trailLine) return [];
    this.coolUntilSeq = state.seq + COOL_BARS;
    this.peakClose = 0;
    return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
  }
}
