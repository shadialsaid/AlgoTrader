"""BacktestResults container and performance metric calculations."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal

import numpy as np
import pandas as pd


@dataclass
class Trade:
    symbol: str
    direction: str          # "LONG" or "SHORT"
    entry_time: datetime
    exit_time: datetime
    entry_price: Decimal
    exit_price: Decimal
    quantity: Decimal
    pnl: Decimal
    exit_reason: str        # stop_loss | take_profit | signal | end_of_data


@dataclass
class BacktestResults:
    strategy_name: str
    symbol: str
    initial_balance: Decimal
    final_balance: Decimal
    trades: list[Trade] = field(default_factory=list)
    equity_curve: pd.DataFrame = field(default_factory=pd.DataFrame)

    # ── Computed properties ───────────────────────────────────────────────────

    @property
    def total_trades(self) -> int:
        return len(self.trades)

    @property
    def winning_trades(self) -> int:
        return sum(1 for t in self.trades if t.pnl > 0)

    @property
    def losing_trades(self) -> int:
        return sum(1 for t in self.trades if t.pnl <= 0)

    @property
    def win_rate(self) -> float:
        if self.total_trades == 0:
            return 0.0
        return self.winning_trades / self.total_trades

    @property
    def total_return_pct(self) -> float:
        if self.initial_balance == 0:
            return 0.0
        return float((self.final_balance - self.initial_balance) / self.initial_balance * 100)

    @property
    def profit_factor(self) -> float:
        gross_profit = sum(float(t.pnl) for t in self.trades if t.pnl > 0)
        gross_loss = abs(sum(float(t.pnl) for t in self.trades if t.pnl < 0))
        if gross_loss == 0:
            return float("inf")
        return gross_profit / gross_loss

    @property
    def max_drawdown_pct(self) -> float:
        if self.equity_curve.empty or "equity" not in self.equity_curve.columns:
            return 0.0
        equity = self.equity_curve["equity"]
        rolling_max = equity.cummax()
        drawdown = (rolling_max - equity) / rolling_max.replace(0, np.nan)
        return float(drawdown.max() * 100)

    @property
    def sharpe_ratio(self) -> float:
        """Annualised Sharpe ratio assuming daily returns."""
        if self.equity_curve.empty or "equity" not in self.equity_curve.columns:
            return 0.0
        equity = self.equity_curve["equity"]
        returns = equity.pct_change().dropna()
        if returns.std() == 0:
            return 0.0
        # Annualise: assume ~365 * 24 hourly bars per year → scale by sqrt(8760)
        return float((returns.mean() / returns.std()) * np.sqrt(8760))

    @property
    def avg_win(self) -> float:
        winners = [float(t.pnl) for t in self.trades if t.pnl > 0]
        return sum(winners) / len(winners) if winners else 0.0

    @property
    def avg_loss(self) -> float:
        losers = [float(t.pnl) for t in self.trades if t.pnl < 0]
        return sum(losers) / len(losers) if losers else 0.0

    @property
    def expectancy(self) -> float:
        """Average expected profit per trade (positive = edge exists)."""
        if self.total_trades == 0:
            return 0.0
        return sum(float(t.pnl) for t in self.trades) / self.total_trades

    @property
    def stop_loss_rate(self) -> float:
        sl_hits = sum(1 for t in self.trades if t.exit_reason == "stop_loss")
        return sl_hits / max(self.total_trades, 1)

    def summary(self) -> str:
        lines = [
            f"{'─' * 55}",
            f"  Strategy : {self.strategy_name}",
            f"  Symbol   : {self.symbol}",
            f"{'─' * 55}",
            f"  Trades      : {self.total_trades}  "
            f"(W:{self.winning_trades} / L:{self.losing_trades})",
            f"  Win Rate    : {self.win_rate:.1%}",
            f"  Profit Fctr : {self.profit_factor:.2f}",
            f"  Expectancy  : ${self.expectancy:.2f} / trade",
            f"  Total Return: {self.total_return_pct:+.2f}%",
            f"  Max Drawdown: {self.max_drawdown_pct:.2f}%",
            f"  Sharpe Ratio: {self.sharpe_ratio:.2f}",
            f"  Avg Win     : ${self.avg_win:.2f}",
            f"  Avg Loss    : ${self.avg_loss:.2f}",
            f"  SL Hit Rate : {self.stop_loss_rate:.1%}",
            f"  Final Bal   : ${float(self.final_balance):.2f}",
            f"{'─' * 55}",
        ]
        return "\n".join(lines)
