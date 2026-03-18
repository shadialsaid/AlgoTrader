"""Abstract Broker interface.

All broker integrations must implement this interface so that the execution
engine and backtester remain exchange-agnostic.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum, auto


class OrderStatus(Enum):
    PENDING = auto()
    FILLED = auto()
    PARTIALLY_FILLED = auto()
    CANCELLED = auto()
    REJECTED = auto()


@dataclass
class OrderResult:
    order_id: str
    symbol: str
    side: str               # "buy" or "sell"
    quantity: Decimal
    filled_quantity: Decimal
    avg_fill_price: Decimal
    status: OrderStatus
    raw: dict               # raw exchange response for debugging


class Broker(ABC):
    """Abstract interface — every exchange adapter must implement these."""

    @abstractmethod
    async def get_balance(self) -> Decimal:
        """Return total available quote-currency balance (e.g. USDT)."""

    @abstractmethod
    async def place_market_order(
        self, symbol: str, side: str, quantity: Decimal
    ) -> OrderResult:
        """Place a market order.  side = 'buy' | 'sell'."""

    @abstractmethod
    async def place_limit_order(
        self, symbol: str, side: str, quantity: Decimal, price: Decimal
    ) -> OrderResult:
        """Place a limit order."""

    @abstractmethod
    async def cancel_order(self, order_id: str, symbol: str) -> bool:
        """Cancel an open order.  Returns True if successfully cancelled."""

    @abstractmethod
    async def get_open_orders(self, symbol: str) -> list[OrderResult]:
        """Return all open orders for a symbol."""

    @abstractmethod
    async def close(self) -> None:
        """Clean up connections."""
