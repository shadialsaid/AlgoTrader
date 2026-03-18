"""SQLite trade journal — persists entries, exits, and PnL for analysis."""

from __future__ import annotations

import json
from decimal import Decimal
from typing import Any

import aiosqlite

from algotrader.config import settings
from algotrader.logger import logger

_DB_PATH = settings.database_url.replace("sqlite+aiosqlite:///", "")

_CREATE_TRADES = """
CREATE TABLE IF NOT EXISTS trades (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    symbol          TEXT NOT NULL,
    direction       TEXT NOT NULL,
    entry_time      TEXT,
    exit_time       TEXT,
    entry_price     TEXT,
    exit_price      TEXT,
    quantity        TEXT,
    pnl             TEXT,
    exit_reason     TEXT,
    strategy        TEXT,
    confidence      REAL,
    metadata        TEXT,
    created_at      TEXT DEFAULT (datetime('now'))
)
"""


class TradeStore:
    def __init__(self) -> None:
        self._db: aiosqlite.Connection | None = None

    async def init(self) -> None:
        self._db = await aiosqlite.connect(_DB_PATH)
        await self._db.execute(_CREATE_TRADES)
        await self._db.commit()
        logger.info(f"Trade database: {_DB_PATH}")

    async def save_entry(self, order: Any, result: Any) -> None:
        if self._db is None:
            return
        await self._db.execute(
            """INSERT INTO trades
               (symbol, direction, entry_time, entry_price, quantity, strategy, confidence)
               VALUES (?, ?, datetime('now'), ?, ?, ?, ?)""",
            (
                order.symbol,
                order.signal_type.name,
                str(order.entry_price),
                str(order.quantity),
                settings.active_strategy,
                order.confidence,
            ),
        )
        await self._db.commit()

    async def save_exit(self, pos: Any, result: Any, exit_reason: str) -> None:
        if self._db is None:
            return
        pnl = (
            (result.avg_fill_price - pos.entry_price) * pos.quantity
            if pos.direction.name == "LONG"
            else (pos.entry_price - result.avg_fill_price) * pos.quantity
        )
        await self._db.execute(
            """UPDATE trades
               SET exit_time=datetime('now'), exit_price=?, pnl=?, exit_reason=?
               WHERE symbol=? AND exit_time IS NULL
               ORDER BY id DESC LIMIT 1""",
            (str(result.avg_fill_price), str(pnl), exit_reason, pos.symbol),
        )
        await self._db.commit()

    async def close(self) -> None:
        if self._db:
            await self._db.close()
