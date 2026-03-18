"""OHLCV data feed backed by ccxt — supports all ccxt-compatible exchanges."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import TYPE_CHECKING

import ccxt.async_support as ccxt
import pandas as pd

from algotrader.config import settings
from algotrader.logger import logger

if TYPE_CHECKING:
    pass

# Column order returned by ccxt for OHLCV data.
_OHLCV_COLS = ["timestamp", "open", "high", "low", "close", "volume"]


def _build_exchange() -> ccxt.Exchange:
    exchange_class = getattr(ccxt, settings.exchange_id)
    return exchange_class(
        {
            "apiKey": settings.exchange_api_key,
            "secret": settings.exchange_api_secret,
            "enableRateLimit": True,
            "options": {"defaultType": "spot"},
        }
    )


class DataFeed:
    """Async OHLCV feed.  One instance shared across all strategies."""

    def __init__(self) -> None:
        self._exchange: ccxt.Exchange = _build_exchange()
        if settings.exchange_sandbox:
            self._exchange.set_sandbox_mode(True)
        self._cache: dict[str, pd.DataFrame] = {}

    async def close(self) -> None:
        await self._exchange.close()

    async def fetch_ohlcv(
        self,
        symbol: str,
        timeframe: str | None = None,
        limit: int | None = None,
    ) -> pd.DataFrame:
        """Return a DataFrame with columns [open, high, low, close, volume]
        indexed by a UTC DatetimeIndex.  Most recent bar is last."""
        tf = timeframe or settings.timeframe
        n = limit or settings.candle_warmup_bars

        raw = await self._exchange.fetch_ohlcv(symbol, timeframe=tf, limit=n)
        return _normalise(raw, symbol)

    async def fetch_latest_bar(self, symbol: str, timeframe: str | None = None) -> pd.Series:
        """Return the most recently *closed* candle as a Series."""
        tf = timeframe or settings.timeframe
        # fetch 2 bars so we can return the second-to-last (confirmed closed)
        df = await self.fetch_ohlcv(symbol, timeframe=tf, limit=2)
        return df.iloc[-2]  # the last fully-closed bar

    async def warmup(self, symbols: list[str]) -> dict[str, pd.DataFrame]:
        """Fetch warmup history for all symbols concurrently."""
        tasks = {sym: self.fetch_ohlcv(sym) for sym in symbols}
        results: dict[str, pd.DataFrame] = {}
        for sym, coro in tasks.items():
            try:
                results[sym] = await coro
                logger.info(f"Loaded {len(results[sym])} candles for {sym}")
            except Exception as exc:
                logger.error(f"Failed to fetch warmup data for {sym}: {exc}")
        self._cache = results
        return results

    async def append_latest(self, symbol: str) -> pd.DataFrame:
        """Fetch the newest closed candle and append it to the cache."""
        if symbol not in self._cache:
            self._cache[symbol] = await self.fetch_ohlcv(symbol)
            return self._cache[symbol]

        new_bar = await self.fetch_latest_bar(symbol)
        df = self._cache[symbol]
        if new_bar.name not in df.index:
            self._cache[symbol] = pd.concat(
                [df, new_bar.to_frame().T], axis=0
            ).iloc[-settings.candle_warmup_bars :]
        return self._cache[symbol]

    def get_cached(self, symbol: str) -> pd.DataFrame | None:
        return self._cache.get(symbol)

    # ------------------------------------------------------------------
    # Convenience: fetch multiple timeframes for multi-TF strategies
    # ------------------------------------------------------------------
    async def fetch_multi_tf(
        self, symbol: str, timeframes: list[str]
    ) -> dict[str, pd.DataFrame]:
        coros = {tf: self.fetch_ohlcv(symbol, timeframe=tf) for tf in timeframes}
        result: dict[str, pd.DataFrame] = {}
        for tf, coro in coros.items():
            result[tf] = await coro
            await asyncio.sleep(0)  # yield to event loop between fetches
        return result


def _normalise(raw: list[list[float | int]], symbol: str) -> pd.DataFrame:
    df = pd.DataFrame(raw, columns=_OHLCV_COLS)
    df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms", utc=True)
    df.set_index("timestamp", inplace=True)
    df.sort_index(inplace=True)
    df.attrs["symbol"] = symbol
    return df
