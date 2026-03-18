"""ccxt-backed Broker implementation.

Supports any exchange that ccxt provides (Binance, Kraken, Bybit, Coinbase,
OKX, etc.).  Sandbox / testnet mode is automatically enabled when
EXCHANGE_SANDBOX=true in settings.
"""

from __future__ import annotations

from decimal import Decimal

import ccxt.async_support as ccxt

from algotrader.config import settings
from algotrader.execution.broker import Broker, OrderResult, OrderStatus
from algotrader.logger import logger


class CcxtBroker(Broker):
    def __init__(self) -> None:
        exchange_class = getattr(ccxt, settings.exchange_id)
        self._exchange: ccxt.Exchange = exchange_class(
            {
                "apiKey": settings.exchange_api_key,
                "secret": settings.exchange_api_secret,
                "enableRateLimit": True,
                "options": {"defaultType": "spot"},
            }
        )
        if settings.exchange_sandbox:
            self._exchange.set_sandbox_mode(True)
            logger.info(f"Broker: {settings.exchange_id} (SANDBOX / PAPER mode)")
        else:
            logger.warning(f"Broker: {settings.exchange_id} *** LIVE TRADING ***")

    async def get_balance(self) -> Decimal:
        raw = await self._exchange.fetch_balance()
        # Return free USDT (or the quote currency of the first symbol)
        quote = settings.symbols[0].split("/")[-1] if settings.symbols else "USDT"
        free = raw.get("free", {}).get(quote, 0.0)
        return Decimal(str(free))

    async def place_market_order(
        self, symbol: str, side: str, quantity: Decimal
    ) -> OrderResult:
        logger.info(f"ORDER market {side.upper()} {symbol} qty={quantity}")
        raw = await self._exchange.create_market_order(
            symbol, side, float(quantity)
        )
        return self._parse_order(raw)

    async def place_limit_order(
        self, symbol: str, side: str, quantity: Decimal, price: Decimal
    ) -> OrderResult:
        logger.info(f"ORDER limit {side.upper()} {symbol} qty={quantity} @ {price}")
        raw = await self._exchange.create_limit_order(
            symbol, side, float(quantity), float(price)
        )
        return self._parse_order(raw)

    async def cancel_order(self, order_id: str, symbol: str) -> bool:
        try:
            await self._exchange.cancel_order(order_id, symbol)
            return True
        except Exception as exc:
            logger.error(f"Cancel order {order_id} failed: {exc}")
            return False

    async def get_open_orders(self, symbol: str) -> list[OrderResult]:
        raw_list = await self._exchange.fetch_open_orders(symbol)
        return [self._parse_order(o) for o in raw_list]

    async def close(self) -> None:
        await self._exchange.close()

    # ── Helper ────────────────────────────────────────────────────────────────

    def _parse_order(self, raw: dict) -> OrderResult:
        status_map = {
            "open": OrderStatus.PENDING,
            "closed": OrderStatus.FILLED,
            "canceled": OrderStatus.CANCELLED,
            "rejected": OrderStatus.REJECTED,
            "partial": OrderStatus.PARTIALLY_FILLED,
        }
        filled = raw.get("filled") or 0.0
        avg_price = raw.get("average") or raw.get("price") or 0.0
        return OrderResult(
            order_id=str(raw.get("id", "")),
            symbol=raw.get("symbol", ""),
            side=raw.get("side", ""),
            quantity=Decimal(str(raw.get("amount") or 0)),
            filled_quantity=Decimal(str(filled)),
            avg_fill_price=Decimal(str(avg_price)),
            status=status_map.get(raw.get("status", ""), OrderStatus.PENDING),
            raw=raw,
        )
