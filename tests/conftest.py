"""Shared test fixtures."""

from __future__ import annotations

from decimal import Decimal

import numpy as np
import pandas as pd
import pytest


def _make_ohlcv(n: int = 300, seed: int = 42) -> pd.DataFrame:
    """Generate synthetic OHLCV data with a mild upward trend."""
    rng = np.random.default_rng(seed)
    returns = rng.normal(0.0003, 0.018, n)
    close = 30_000 * np.cumprod(1 + returns)
    high = close * (1 + rng.uniform(0.001, 0.015, n))
    low = close * (1 - rng.uniform(0.001, 0.015, n))
    open_ = close * (1 + rng.normal(0, 0.005, n))
    volume = rng.uniform(100, 2000, n)
    idx = pd.date_range("2023-01-01", periods=n, freq="1h", tz="UTC")
    return pd.DataFrame(
        {"open": open_, "high": high, "low": low, "close": close, "volume": volume},
        index=idx,
    )


def _make_trending_ohlcv(n: int = 300) -> pd.DataFrame:
    """Strong uptrend data."""
    rng = np.random.default_rng(99)
    returns = rng.normal(0.002, 0.008, n)
    close = 30_000 * np.cumprod(1 + returns)
    high = close * 1.005
    low = close * 0.995
    open_ = close * 0.999
    volume = rng.uniform(500, 3000, n)
    idx = pd.date_range("2023-01-01", periods=n, freq="1h", tz="UTC")
    return pd.DataFrame(
        {"open": open_, "high": high, "low": low, "close": close, "volume": volume},
        index=idx,
    )


def _make_ranging_ohlcv(n: int = 300) -> pd.DataFrame:
    """Sideways / mean-reverting data."""
    t = np.linspace(0, 8 * np.pi, n)
    close = 30_000 + 1_500 * np.sin(t)
    high = close + 200
    low = close - 200
    open_ = close + np.random.default_rng(7).uniform(-100, 100, n)
    volume = np.random.default_rng(7).uniform(300, 1500, n)
    idx = pd.date_range("2023-01-01", periods=n, freq="1h", tz="UTC")
    return pd.DataFrame(
        {"open": open_, "high": high, "low": low, "close": close, "volume": volume},
        index=idx,
    )


@pytest.fixture()
def ohlcv() -> pd.DataFrame:
    return _make_ohlcv()


@pytest.fixture()
def trending_ohlcv() -> pd.DataFrame:
    return _make_trending_ohlcv()


@pytest.fixture()
def ranging_ohlcv() -> pd.DataFrame:
    return _make_ranging_ohlcv()


@pytest.fixture()
def symbol() -> str:
    return "BTC/USDT"


@pytest.fixture()
def initial_balance() -> Decimal:
    return Decimal("10000")
