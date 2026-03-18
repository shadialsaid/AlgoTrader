"""Integration tests for DataFeed — require network access.

Run with:  pytest -m integration
"""

import pytest

pytestmark = pytest.mark.integration


@pytest.mark.asyncio
async def test_fetch_ohlcv_returns_dataframe() -> None:
    """Fetch live candles from Binance public API (no key needed)."""
    from algotrader.data.feed import DataFeed

    feed = DataFeed()
    try:
        df = await feed.fetch_ohlcv("BTC/USDT", timeframe="1h", limit=50)
        assert len(df) > 0
        assert set(df.columns) >= {"open", "high", "low", "close", "volume"}
        assert df.index.tz is not None  # UTC
    finally:
        await feed.close()
