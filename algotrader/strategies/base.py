"""Abstract base class that all strategies must subclass."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from decimal import Decimal
from enum import Enum, auto
from typing import Any


class SignalType(Enum):
    LONG = auto()
    SHORT = auto()
    CLOSE_LONG = auto()
    CLOSE_SHORT = auto()
    HOLD = auto()


@dataclass
class Signal:
    """A trading signal produced by a strategy.

    Attributes:
        signal_type: The direction / action.
        symbol: The trading pair (e.g. "BTC/USDT").
        price: Suggested entry price (None = use market price).
        stop_loss: Hard stop-loss price.
        take_profit: Hard take-profit price.
        confidence: 0.0–1.0 confidence score used by EnsembleStrategy.
        metadata: Arbitrary extra information for logging / debugging.
    """

    signal_type: SignalType
    symbol: str
    price: Decimal | None = None
    stop_loss: Decimal | None = None
    take_profit: Decimal | None = None
    confidence: float = 1.0
    metadata: dict[str, Any] = field(default_factory=dict)

    @property
    def is_entry(self) -> bool:
        return self.signal_type in (SignalType.LONG, SignalType.SHORT)

    @property
    def is_exit(self) -> bool:
        return self.signal_type in (SignalType.CLOSE_LONG, SignalType.CLOSE_SHORT)


import pandas as pd  # noqa: E402 — placed here to avoid circular import issues


class Strategy(ABC):
    """All concrete strategies must implement `generate_signal`.

    Strategies are *stateless* with respect to positions — they only look at
    price/indicator data and emit a Signal.  Position & risk management is
    handled by RiskManager + ExecutionEngine.
    """

    @property
    @abstractmethod
    def name(self) -> str:
        """Unique identifier used in logs and the database."""

    @abstractmethod
    def generate_signal(self, df: pd.DataFrame, symbol: str) -> Signal:
        """Analyse the OHLCV DataFrame and return a Signal.

        Args:
            df: OHLCV DataFrame with DatetimeIndex (UTC), newest bar last.
                Must contain at least `candle_warmup_bars` rows.
            symbol: The trading pair this data belongs to.

        Returns:
            A Signal.  Return SignalType.HOLD when no action is warranted.
        """

    def __repr__(self) -> str:
        return f"{self.__class__.__name__}(name={self.name!r})"
