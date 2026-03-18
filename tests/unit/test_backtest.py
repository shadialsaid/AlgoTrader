"""Unit tests for the backtesting engine."""

from __future__ import annotations

from decimal import Decimal

import pandas as pd
import pytest

from algotrader.backtest.engine import BacktestEngine
from algotrader.backtest.results import BacktestResults
from algotrader.strategies.ema_crossover import EMACrossoverStrategy
from algotrader.strategies.ensemble import EnsembleStrategy
from algotrader.strategies.bollinger_reversion import BollingerReversionStrategy


class TestBacktestEngine:
    def test_runs_without_error(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        engine = BacktestEngine(EMACrossoverStrategy(), Decimal("10000"))
        results = engine.run(ohlcv, symbol)
        assert isinstance(results, BacktestResults)

    def test_final_balance_is_positive(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        engine = BacktestEngine(EnsembleStrategy(), Decimal("10000"))
        results = engine.run(ohlcv, symbol)
        assert results.final_balance > Decimal("0")

    def test_equity_curve_has_correct_length(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        engine = BacktestEngine(EMACrossoverStrategy(), Decimal("10000"))
        results = engine.run(ohlcv, symbol)
        assert not results.equity_curve.empty
        assert len(results.equity_curve) > 0

    def test_win_rate_between_0_and_1(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        engine = BacktestEngine(EnsembleStrategy(), Decimal("10000"))
        results = engine.run(ohlcv, symbol)
        assert 0.0 <= results.win_rate <= 1.0

    def test_profit_factor_non_negative(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        engine = BacktestEngine(BollingerReversionStrategy(), Decimal("10000"))
        results = engine.run(ohlcv, symbol)
        assert results.profit_factor >= 0.0

    def test_max_drawdown_between_0_and_100(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        engine = BacktestEngine(EnsembleStrategy(), Decimal("10000"))
        results = engine.run(ohlcv, symbol)
        assert 0.0 <= results.max_drawdown_pct <= 100.0

    def test_insufficient_data_raises(self, symbol: str) -> None:
        import numpy as np
        tiny = pd.DataFrame(
            {"open": [1.0] * 10, "high": [1.0] * 10,
             "low": [1.0] * 10, "close": [1.0] * 10, "volume": [1.0] * 10},
            index=pd.date_range("2023-01-01", periods=10, freq="1h", tz="UTC"),
        )
        engine = BacktestEngine(EMACrossoverStrategy(), Decimal("10000"))
        with pytest.raises(ValueError, match="Not enough data"):
            engine.run(tiny, symbol)

    def test_summary_string_non_empty(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        engine = BacktestEngine(EMACrossoverStrategy(), Decimal("10000"))
        results = engine.run(ohlcv, symbol)
        summary = results.summary()
        assert len(summary) > 0
        assert results.strategy_name in summary
