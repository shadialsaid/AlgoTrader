"""Ensemble Strategy — weighted vote across all sub-strategies.

Design
------
* Combines EMA Crossover, Bollinger Reversion, and RSI Momentum.
* Each sub-strategy votes with its confidence score.
* The regime detector (ADX-based) dynamically adjusts weights:
    - Trending (ADX > 25):  EMA Crossover 50%, RSI Momentum 35%, BB 15%
    - Ranging  (ADX ≤ 25):  EMA Crossover 20%, RSI Momentum 25%, BB 55%
* Entry fires when weighted vote exceeds the consensus_threshold (default 0.5).
* Stop-loss and take-profit are derived from the highest-confidence sub-signal.
"""

from __future__ import annotations

import pandas as pd

from algotrader.data.indicators import adx
from algotrader.strategies.base import Signal, SignalType, Strategy
from algotrader.strategies.bollinger_reversion import BollingerReversionStrategy
from algotrader.strategies.ema_crossover import EMACrossoverStrategy
from algotrader.strategies.rsi_momentum import RSIMomentumStrategy

_TREND_WEIGHTS = {
    "ema_crossover": 0.50,
    "bollinger_reversion": 0.15,
    "rsi_momentum": 0.35,
}
_RANGE_WEIGHTS = {
    "ema_crossover": 0.20,
    "bollinger_reversion": 0.55,
    "rsi_momentum": 0.25,
}
_CONSENSUS_THRESHOLD = 0.45


class EnsembleStrategy(Strategy):
    """Weighted ensemble of the three core strategies."""

    def __init__(self) -> None:
        self._sub: list[Strategy] = [
            EMACrossoverStrategy(),
            BollingerReversionStrategy(),
            RSIMomentumStrategy(),
        ]

    @property
    def name(self) -> str:
        return "ensemble"

    def generate_signal(self, df: pd.DataFrame, symbol: str) -> Signal:
        adx_val = adx(df).iloc[-1]
        is_trending = float(adx_val) > 25.0
        weights = _TREND_WEIGHTS if is_trending else _RANGE_WEIGHTS

        signals = {s.name: s.generate_signal(df, symbol) for s in self._sub}

        # Aggregate weighted votes per direction
        long_score = 0.0
        short_score = 0.0
        close_long_score = 0.0
        close_short_score = 0.0
        best_long: Signal | None = None
        best_short: Signal | None = None

        for name, sig in signals.items():
            w = weights.get(name, 0.33)
            if sig.signal_type == SignalType.LONG:
                long_score += w * sig.confidence
                if best_long is None or sig.confidence > best_long.confidence:
                    best_long = sig
            elif sig.signal_type == SignalType.SHORT:
                short_score += w * sig.confidence
                if best_short is None or sig.confidence > best_short.confidence:
                    best_short = sig
            elif sig.signal_type == SignalType.CLOSE_LONG:
                close_long_score += w * sig.confidence
            elif sig.signal_type == SignalType.CLOSE_SHORT:
                close_short_score += w * sig.confidence

        # Exit signals take priority
        if close_long_score > _CONSENSUS_THRESHOLD:
            return Signal(
                signal_type=SignalType.CLOSE_LONG,
                symbol=symbol,
                confidence=close_long_score,
                metadata={"regime": "trending" if is_trending else "ranging", "adx": float(adx_val)},
            )
        if close_short_score > _CONSENSUS_THRESHOLD:
            return Signal(
                signal_type=SignalType.CLOSE_SHORT,
                symbol=symbol,
                confidence=close_short_score,
                metadata={"regime": "trending" if is_trending else "ranging", "adx": float(adx_val)},
            )

        if long_score > _CONSENSUS_THRESHOLD and long_score > short_score and best_long:
            return Signal(
                signal_type=SignalType.LONG,
                symbol=symbol,
                price=best_long.price,
                stop_loss=best_long.stop_loss,
                take_profit=best_long.take_profit,
                confidence=long_score,
                metadata={
                    "regime": "trending" if is_trending else "ranging",
                    "adx": float(adx_val),
                    "scores": {"long": long_score, "short": short_score},
                    "sub_signals": {k: v.signal_type.name for k, v in signals.items()},
                },
            )

        if short_score > _CONSENSUS_THRESHOLD and short_score > long_score and best_short:
            return Signal(
                signal_type=SignalType.SHORT,
                symbol=symbol,
                price=best_short.price,
                stop_loss=best_short.stop_loss,
                take_profit=best_short.take_profit,
                confidence=short_score,
                metadata={
                    "regime": "trending" if is_trending else "ranging",
                    "adx": float(adx_val),
                    "scores": {"long": long_score, "short": short_score},
                    "sub_signals": {k: v.signal_type.name for k, v in signals.items()},
                },
            )

        return Signal(
            signal_type=SignalType.HOLD,
            symbol=symbol,
            confidence=0.0,
            metadata={"adx": float(adx_val), "long_score": long_score, "short_score": short_score},
        )
