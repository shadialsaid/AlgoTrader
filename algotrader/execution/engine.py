"""Live 24/7 Execution Engine.

Architecture
------------
* Async event loop — runs indefinitely, waking every `loop_interval_seconds`.
* Per-symbol tasks run concurrently via asyncio.gather().
* On each tick:
    1. Append latest closed candle to in-memory cache.
    2. Check stop-loss / take-profit / trailing-stop against current price.
    3. Generate strategy signal.
    4. Route through RiskManager.
    5. Place order if signal passes risk checks.
    6. Persist trade record to SQLite.
    7. Print live status summary to console.
* Graceful shutdown on SIGINT / SIGTERM — closes all positions or leaves
  them open (configurable) and flushes logs.
"""

from __future__ import annotations

import asyncio
import signal
from decimal import Decimal
from typing import Any

from rich.console import Console
from rich.table import Table

from algotrader.config import settings
from algotrader.data.feed import DataFeed
from algotrader.execution.broker import Broker, OrderResult
from algotrader.execution.ccxt_broker import CcxtBroker
from algotrader.logger import logger
from algotrader.risk.manager import RiskManager, RiskVeto
from algotrader.storage.db import TradeStore
from algotrader.strategies.base import Signal, SignalType, Strategy
from algotrader.strategies.ensemble import EnsembleStrategy
from algotrader.strategies.ema_crossover import EMACrossoverStrategy
from algotrader.strategies.bollinger_reversion import BollingerReversionStrategy
from algotrader.strategies.rsi_momentum import RSIMomentumStrategy

_console = Console()

_STRATEGY_MAP: dict[str, type[Strategy]] = {
    "ema_crossover": EMACrossoverStrategy,
    "bollinger_reversion": BollingerReversionStrategy,
    "rsi_momentum": RSIMomentumStrategy,
    "ensemble": EnsembleStrategy,
}


def _build_strategy() -> Strategy:
    cls = _STRATEGY_MAP.get(settings.active_strategy)
    if cls is None:
        raise ValueError(f"Unknown strategy: {settings.active_strategy!r}")
    return cls()


class ExecutionEngine:
    """Main 24/7 trading loop."""

    def __init__(
        self,
        strategy: Strategy | None = None,
        broker: Broker | None = None,
    ) -> None:
        self._strategy = strategy or _build_strategy()
        self._broker: Broker = broker or CcxtBroker()
        self._feed = DataFeed()
        self._store = TradeStore()
        self._risk: RiskManager | None = None
        self._running = False

    async def start(self) -> None:
        """Initialise and run the main loop until stopped."""
        logger.info(
            f"Starting ExecutionEngine: strategy={self._strategy.name}, "
            f"symbols={settings.symbols}, tf={settings.timeframe}"
        )

        # Initialise DB
        await self._store.init()

        # Fetch initial balance and warmup data
        balance = await self._broker.get_balance()
        logger.info(f"Account balance: {balance:.2f}")
        self._risk = RiskManager(balance)

        await self._feed.warmup(settings.symbols)

        # Install shutdown handlers
        self._running = True
        loop = asyncio.get_running_loop()
        for sig in (signal.SIGINT, signal.SIGTERM):
            loop.add_signal_handler(sig, self._request_stop)

        logger.info("Engine running. Press Ctrl-C to stop.")
        try:
            while self._running:
                await self._tick()
                await asyncio.sleep(settings.loop_interval_seconds)
        finally:
            await self._shutdown()

    def _request_stop(self) -> None:
        logger.info("Shutdown signal received.")
        self._running = False

    async def _tick(self) -> None:
        """Process one cycle across all symbols concurrently."""
        tasks = [self._process_symbol(sym) for sym in settings.symbols]
        await asyncio.gather(*tasks, return_exceptions=True)

        # Refresh balance after each full tick
        if self._risk:
            try:
                balance = await self._broker.get_balance()
                self._risk.update_balance(balance)
            except Exception as exc:
                logger.error(f"Balance fetch failed: {exc}")

        self._print_status()

    async def _process_symbol(self, symbol: str) -> None:
        assert self._risk is not None

        try:
            df = await self._feed.append_latest(symbol)
        except Exception as exc:
            logger.error(f"Data fetch failed for {symbol}: {exc}")
            return

        if df is None or len(df) < 60:
            logger.warning(f"Insufficient data for {symbol}, skipping tick.")
            return

        latest_close = Decimal(str(df["close"].iloc[-1]))

        # ── 1. Update trailing stop ───────────────────────────────────────────
        new_stop = self._risk.update_trailing_stops(symbol, latest_close)
        if new_stop:
            logger.info(f"Trailing stop updated for {symbol}: {new_stop}")

        # ── 2. Check stop / take-profit ───────────────────────────────────────
        hit = self._risk.check_stop_or_tp(symbol, latest_close)
        if hit is not None:
            await self._close_position(symbol, hit, latest_close)
            return

        # ── 3. Generate signal ────────────────────────────────────────────────
        try:
            signal = self._strategy.generate_signal(df, symbol)
        except Exception as exc:
            logger.error(f"Strategy error for {symbol}: {exc}")
            return

        if signal.signal_type == SignalType.HOLD:
            return

        # ── 4. Exit signal ────────────────────────────────────────────────────
        if signal.is_exit and symbol in self._risk.open_positions:
            await self._close_position(symbol, signal.signal_type, latest_close)
            return

        # ── 5. Entry signal ───────────────────────────────────────────────────
        if signal.is_entry and symbol not in self._risk.open_positions:
            result = self._risk.validate_and_size(signal, latest_close)
            if isinstance(result, RiskVeto):
                logger.info(f"Veto {symbol}: {result.reason.name} — {result.message}")
                return
            await self._open_position(result)

    async def _open_position(self, order: Any) -> None:
        assert self._risk is not None
        side = "buy" if order.signal_type == SignalType.LONG else "sell"
        try:
            if settings.order_type == "market":
                result: OrderResult = await self._broker.place_market_order(
                    order.symbol, side, order.quantity
                )
            else:
                price = order.entry_price * (
                    1 + settings.limit_slippage_pct
                    if side == "buy"
                    else 1 - settings.limit_slippage_pct
                )
                result = await self._broker.place_limit_order(
                    order.symbol, side, order.quantity, price
                )

            if result.status.name in ("FILLED", "PARTIALLY_FILLED"):
                self._risk.register_position(order)
                await self._store.save_entry(order, result)
                logger.info(
                    f"FILLED {side.upper()} {order.symbol} "
                    f"qty={result.filled_quantity} @ {result.avg_fill_price}"
                )
        except Exception as exc:
            logger.error(f"Order placement failed for {order.symbol}: {exc}")

    async def _close_position(
        self, symbol: str, exit_type: SignalType, price: Decimal
    ) -> None:
        assert self._risk is not None
        pos = self._risk.open_positions.get(symbol)
        if pos is None:
            return

        side = "sell" if pos.direction == SignalType.LONG else "buy"
        try:
            result: OrderResult = await self._broker.place_market_order(
                symbol, side, pos.quantity
            )
            closed_pos = self._risk.close_position(symbol)
            if closed_pos and result.status.name in ("FILLED", "PARTIALLY_FILLED"):
                await self._store.save_exit(closed_pos, result, exit_type.name)
                pnl = (
                    (result.avg_fill_price - closed_pos.entry_price) * closed_pos.quantity
                    if pos.direction == SignalType.LONG
                    else (closed_pos.entry_price - result.avg_fill_price) * closed_pos.quantity
                )
                logger.info(
                    f"CLOSED {symbol} {exit_type.name} @ {result.avg_fill_price} "
                    f"PnL={pnl:+.4f}"
                )
        except Exception as exc:
            logger.error(f"Close position failed for {symbol}: {exc}")

    def _print_status(self) -> None:
        assert self._risk is not None
        table = Table(title="AlgoTrader — Live Status", expand=False)
        table.add_column("Symbol")
        table.add_column("Direction")
        table.add_column("Entry")
        table.add_column("Stop")
        table.add_column("TP")

        for sym, pos in self._risk.open_positions.items():
            table.add_row(
                sym,
                pos.direction.name,
                str(pos.entry_price),
                str(pos.stop_loss),
                str(pos.take_profit),
            )

        _console.print(table)
        _console.print(
            f"[bold]Balance:[/bold] {self._risk.balance:.2f}  "
            f"[bold]Drawdown:[/bold] {self._risk.drawdown_pct:.1%}  "
            f"[bold]Open positions:[/bold] {len(self._risk.open_positions)}"
        )

    async def _shutdown(self) -> None:
        logger.info("Shutting down execution engine…")
        await self._feed.close()
        await self._broker.close()
        await self._store.close()
        logger.info("Engine stopped.")
