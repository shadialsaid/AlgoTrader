"""Unit tests for trading strategies."""

from __future__ import annotations

import pandas as pd
import pytest

from algotrader.strategies.base import Signal, SignalType
from algotrader.strategies.bollinger_reversion import BollingerReversionStrategy
from algotrader.strategies.ema_crossover import EMACrossoverStrategy
from algotrader.strategies.ensemble import EnsembleStrategy
from algotrader.strategies.rsi_momentum import RSIMomentumStrategy


class TestEMACrossoverStrategy:
    def test_returns_signal(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = EMACrossoverStrategy()
        sig = strat.generate_signal(ohlcv, symbol)
        assert isinstance(sig, Signal)

    def test_signal_has_valid_type(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = EMACrossoverStrategy()
        sig = strat.generate_signal(ohlcv, symbol)
        assert sig.signal_type in SignalType

    def test_long_signal_has_stop_below_entry(self, trending_ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = EMACrossoverStrategy()
        sig = strat.generate_signal(trending_ohlcv, symbol)
        if sig.signal_type == SignalType.LONG:
            assert sig.stop_loss is not None
            assert sig.stop_loss < sig.price  # type: ignore[operator]

    def test_short_signal_has_stop_above_entry(self, ranging_ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = EMACrossoverStrategy()
        sig = strat.generate_signal(ranging_ohlcv, symbol)
        if sig.signal_type == SignalType.SHORT:
            assert sig.stop_loss is not None
            assert sig.stop_loss > sig.price  # type: ignore[operator]

    def test_confidence_between_0_and_1(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = EMACrossoverStrategy()
        sig = strat.generate_signal(ohlcv, symbol)
        assert 0.0 <= sig.confidence <= 1.0

    def test_name(self) -> None:
        assert EMACrossoverStrategy().name == "ema_crossover"


class TestBollingerReversionStrategy:
    def test_returns_signal(self, ranging_ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = BollingerReversionStrategy()
        sig = strat.generate_signal(ranging_ohlcv, symbol)
        assert isinstance(sig, Signal)

    def test_name(self) -> None:
        assert BollingerReversionStrategy().name == "bollinger_reversion"

    def test_confidence_valid(self, ranging_ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = BollingerReversionStrategy()
        sig = strat.generate_signal(ranging_ohlcv, symbol)
        assert 0.0 <= sig.confidence <= 1.0

    def test_entry_signals_have_stop_loss(self, ranging_ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = BollingerReversionStrategy()
        sig = strat.generate_signal(ranging_ohlcv, symbol)
        if sig.is_entry:
            assert sig.stop_loss is not None


class TestRSIMomentumStrategy:
    def test_returns_signal(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = RSIMomentumStrategy()
        sig = strat.generate_signal(ohlcv, symbol)
        assert isinstance(sig, Signal)

    def test_name(self) -> None:
        assert RSIMomentumStrategy().name == "rsi_momentum"

    def test_trending_data_can_produce_long(self, trending_ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = RSIMomentumStrategy()
        # Run over many windows to find at least one LONG signal
        found_long = False
        for i in range(60, len(trending_ohlcv)):
            sig = strat.generate_signal(trending_ohlcv.iloc[:i], symbol)
            if sig.signal_type == SignalType.LONG:
                found_long = True
                break
        assert found_long, "Expected at least one LONG signal on trending data"


class TestEnsembleStrategy:
    def test_returns_signal(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = EnsembleStrategy()
        sig = strat.generate_signal(ohlcv, symbol)
        assert isinstance(sig, Signal)

    def test_name(self) -> None:
        assert EnsembleStrategy().name == "ensemble"

    def test_metadata_has_adx(self, ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = EnsembleStrategy()
        sig = strat.generate_signal(ohlcv, symbol)
        assert "adx" in sig.metadata

    def test_entry_signals_have_stop_and_tp(self, trending_ohlcv: pd.DataFrame, symbol: str) -> None:
        strat = EnsembleStrategy()
        for i in range(80, len(trending_ohlcv)):
            sig = strat.generate_signal(trending_ohlcv.iloc[:i], symbol)
            if sig.is_entry:
                assert sig.stop_loss is not None, "Entry signal must have stop-loss"
                assert sig.take_profit is not None, "Entry signal must have take-profit"
                break
