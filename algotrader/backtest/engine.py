"""Event-driven backtesting engine.

Walk-forward simulation
-----------------------
* Iterates candle-by-candle over historical OHLCV data.
* At each bar: checks existing stop/TP, runs strategy, applies risk manager,
  simulates fills at the next bar's open (realistic fill assumption).
* Accounts for a configurable slippage/commission.
* Produces a full trade log and equity curve for analytics.
"""

from __future__ import annotations

from decimal import Decimal
from typing import Any

import pandas as pd

from algotrader.backtest.results import BacktestResults, Trade
from algotrader.config import settings
from algotrader.data.indicators import atr
from algotrader.logger import logger
from algotrader.risk.manager import RiskManager, RiskVeto
from algotrader.strategies.base import Signal, SignalType, Strategy

# Simulated round-trip commission (maker + taker)
_COMMISSION_PCT = Decimal("0.001")   # 0.1% per side = 0.2% round-trip


class BacktestEngine:
    """Run a strategy over a historical OHLCV DataFrame and return results."""

    def __init__(
        self,
        strategy: Strategy,
        initial_balance: Decimal = Decimal("10000"),
        commission_pct: Decimal = _COMMISSION_PCT,
    ) -> None:
        self._strategy = strategy
        self._initial_balance = initial_balance
        self._commission_pct = commission_pct

    def run(self, df: pd.DataFrame, symbol: str) -> BacktestResults:
        """Simulate trading over the full DataFrame.

        Args:
            df: OHLCV DataFrame with DatetimeIndex, at least 100 rows.
            symbol: Trading pair label for the results report.
        """
        warmup = max(settings.candle_warmup_bars // 2, 60)
        if len(df) < warmup + 10:
            raise ValueError(f"Not enough data: need >{warmup} rows, got {len(df)}")

        balance = self._initial_balance
        risk = RiskManager(balance)
        trades: list[Trade] = []
        equity_curve: list[dict[str, Any]] = []

        for i in range(warmup, len(df) - 1):
            window = df.iloc[: i + 1]
            bar = df.iloc[i]
            next_bar = df.iloc[i + 1]
            ts = df.index[i]

            close_price = Decimal(str(bar["close"]))
            next_open = Decimal(str(next_bar["open"]))

            # ── 1. Update trailing stops ──────────────────────────────────────
            risk.update_trailing_stops(symbol, close_price)

            # ── 2. Check stop-loss / take-profit hits ─────────────────────────
            exit_type = risk.check_stop_or_tp(symbol, close_price)
            if exit_type is not None:
                trade = self._close_position(
                    symbol, exit_type, close_price, ts, risk, balance
                )
                if trade:
                    trades.append(trade)
                    balance = self._apply_pnl(balance, trade)
                    risk.update_balance(balance)

            # ── 3. Generate strategy signal ───────────────────────────────────
            signal = self._strategy.generate_signal(window, symbol)

            # ── 4. Handle exit signals ────────────────────────────────────────
            if signal.is_exit and symbol in risk.open_positions:
                trade = self._close_position(
                    symbol, signal.signal_type, close_price, ts, risk, balance
                )
                if trade:
                    trades.append(trade)
                    balance = self._apply_pnl(balance, trade)
                    risk.update_balance(balance)

            # ── 5. Handle entry signals ───────────────────────────────────────
            elif signal.is_entry and symbol not in risk.open_positions:
                result = risk.validate_and_size(signal, next_open)
                if isinstance(result, RiskVeto):
                    logger.debug(f"[{ts}] VETO {result.reason.name}: {result.message}")
                else:
                    # Fill at next bar's open (slippage simulation)
                    commission = next_open * result.quantity * self._commission_pct
                    risk.register_position(result)
                    logger.debug(
                        f"[{ts}] ENTER {signal.signal_type.name} {symbol} "
                        f"qty={result.quantity} @ {next_open}"
                    )

            # ── 6. Record equity ──────────────────────────────────────────────
            unrealised = self._unrealised_pnl(symbol, close_price, risk)
            equity_curve.append(
                {"timestamp": ts, "balance": float(balance), "equity": float(balance + unrealised)}
            )

        # Force-close any open positions at the last close
        if symbol in risk.open_positions:
            last_close = Decimal(str(df.iloc[-1]["close"]))
            last_ts = df.index[-1]
            pos = risk.open_positions[symbol]
            trade = Trade(
                symbol=symbol,
                direction=pos.direction.name,
                entry_time=pos.entry_time,
                exit_time=last_ts,
                entry_price=pos.entry_price,
                exit_price=last_close,
                quantity=pos.quantity,
                pnl=self._calc_pnl(pos.direction, pos.entry_price, last_close, pos.quantity),
                exit_reason="end_of_data",
            )
            trades.append(trade)
            balance = self._apply_pnl(balance, trade)

        equity_df = pd.DataFrame(equity_curve).set_index("timestamp") if equity_curve else pd.DataFrame()

        return BacktestResults(
            strategy_name=self._strategy.name,
            symbol=symbol,
            initial_balance=self._initial_balance,
            final_balance=balance,
            trades=trades,
            equity_curve=equity_df,
        )

    # ── Private helpers ───────────────────────────────────────────────────────

    def _close_position(
        self,
        symbol: str,
        exit_type: SignalType,
        price: Decimal,
        ts: Any,
        risk: RiskManager,
        balance: Decimal,
    ) -> Trade | None:
        pos = risk.close_position(symbol)
        if pos is None:
            return None
        pnl = self._calc_pnl(pos.direction, pos.entry_price, price, pos.quantity)
        commission = price * pos.quantity * self._commission_pct * 2
        pnl -= commission
        reason = "stop_loss" if (
            (pos.direction == SignalType.LONG and price <= pos.stop_loss) or
            (pos.direction == SignalType.SHORT and price >= pos.stop_loss)
        ) else "take_profit" if (
            (pos.direction == SignalType.LONG and price >= pos.take_profit) or
            (pos.direction == SignalType.SHORT and price <= pos.take_profit)
        ) else "signal"

        return Trade(
            symbol=symbol,
            direction=pos.direction.name,
            entry_time=pos.entry_time,
            exit_time=ts,
            entry_price=pos.entry_price,
            exit_price=price,
            quantity=pos.quantity,
            pnl=pnl,
            exit_reason=reason,
        )

    def _calc_pnl(
        self,
        direction: SignalType,
        entry: Decimal,
        exit_price: Decimal,
        qty: Decimal,
    ) -> Decimal:
        if direction == SignalType.LONG:
            return (exit_price - entry) * qty
        return (entry - exit_price) * qty

    def _apply_pnl(self, balance: Decimal, trade: Trade) -> Decimal:
        return balance + trade.pnl

    def _unrealised_pnl(
        self, symbol: str, current_price: Decimal, risk: RiskManager
    ) -> Decimal:
        pos = risk.open_positions.get(symbol)
        if pos is None:
            return Decimal("0")
        return self._calc_pnl(pos.direction, pos.entry_price, current_price, pos.quantity)
