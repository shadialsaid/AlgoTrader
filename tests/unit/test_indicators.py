"""Unit tests for technical indicators."""

import numpy as np
import pandas as pd
import pytest

from algotrader.data.indicators import atr, bollinger_bands, ema, macd, rsi, sma


def _series(values: list[float]) -> pd.Series:
    return pd.Series(values, dtype=float)


class TestEMA:
    def test_same_values_returns_same_value(self) -> None:
        s = _series([100.0] * 50)
        result = ema(s, 10)
        assert abs(result.iloc[-1] - 100.0) < 1e-6

    def test_rises_with_increasing_input(self) -> None:
        s = _series(list(range(1, 51)))
        result = ema(s, 5)
        assert result.iloc[-1] > result.iloc[20]

    def test_length_preserved(self) -> None:
        s = _series(list(range(100)))
        assert len(ema(s, 20)) == 100


class TestRSI:
    def test_range_0_to_100(self, ohlcv: pd.DataFrame) -> None:
        r = rsi(ohlcv["close"], 14)
        valid = r.dropna()
        assert (valid >= 0).all() and (valid <= 100).all()

    def test_overbought_on_strong_uptrend(self) -> None:
        # 50 consecutive up bars → RSI should be very high
        s = _series([float(i) for i in range(50, 100)])
        r = rsi(s, 14)
        assert r.dropna().iloc[-1] > 70

    def test_oversold_on_strong_downtrend(self) -> None:
        s = _series([float(i) for i in range(100, 50, -1)])
        r = rsi(s, 14)
        assert r.dropna().iloc[-1] < 30


class TestMACD:
    def test_columns_present(self, ohlcv: pd.DataFrame) -> None:
        m = macd(ohlcv["close"])
        assert set(m.columns) == {"macd", "signal", "histogram"}

    def test_histogram_equals_macd_minus_signal(self, ohlcv: pd.DataFrame) -> None:
        m = macd(ohlcv["close"])
        diff = (m["macd"] - m["signal"] - m["histogram"]).abs()
        assert diff.max() < 1e-9

    def test_length_preserved(self, ohlcv: pd.DataFrame) -> None:
        m = macd(ohlcv["close"])
        assert len(m) == len(ohlcv)


class TestBollingerBands:
    def test_price_mostly_within_bands(self, ohlcv: pd.DataFrame) -> None:
        bb = bollinger_bands(ohlcv["close"], 20, 2.0)
        close = ohlcv["close"]
        within = ((close >= bb["lower"]) & (close <= bb["upper"])).iloc[20:]
        # Expect ~95% containment (2σ)
        assert within.mean() > 0.90

    def test_upper_greater_than_lower(self, ohlcv: pd.DataFrame) -> None:
        bb = bollinger_bands(ohlcv["close"], 20, 2.0)
        valid = bb.dropna()
        assert (valid["upper"] > valid["lower"]).all()

    def test_mid_equals_sma(self, ohlcv: pd.DataFrame) -> None:
        bb = bollinger_bands(ohlcv["close"], 20, 2.0)
        sma20 = sma(ohlcv["close"], 20)
        diff = (bb["mid"] - sma20).abs().dropna()
        assert diff.max() < 1e-9


class TestATR:
    def test_atr_positive(self, ohlcv: pd.DataFrame) -> None:
        a = atr(ohlcv, 14).dropna()
        assert (a > 0).all()

    def test_atr_higher_on_volatile_data(self) -> None:
        # Calm data
        n = 100
        calm = pd.DataFrame(
            {"high": [101.0] * n, "low": [99.0] * n, "close": [100.0] * n}
        )
        # Volatile data
        volatile = pd.DataFrame(
            {"high": [110.0] * n, "low": [90.0] * n, "close": [100.0] * n}
        )
        assert atr(volatile, 14).iloc[-1] > atr(calm, 14).iloc[-1]
