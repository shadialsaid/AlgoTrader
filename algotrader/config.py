"""Centralised configuration loaded from environment variables / .env file."""

from decimal import Decimal
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Exchange ──────────────────────────────────────────────────────────────
    exchange_id: str = "binance"
    exchange_api_key: str = ""
    exchange_api_secret: str = ""
    exchange_sandbox: bool = True

    # ── Universe ──────────────────────────────────────────────────────────────
    symbols: list[str] = ["BTC/USDT", "ETH/USDT"]
    timeframe: str = "1h"

    # ── Strategy ──────────────────────────────────────────────────────────────
    active_strategy: Literal[
        "ema_crossover", "bollinger_reversion", "rsi_momentum", "ensemble"
    ] = "ensemble"

    # ── Risk ──────────────────────────────────────────────────────────────────
    risk_per_trade: Decimal = Decimal("0.01")
    max_position_pct: Decimal = Decimal("0.10")
    atr_stop_multiplier: Decimal = Decimal("1.5")
    take_profit_ratio: Decimal = Decimal("2.0")
    trailing_stop_enabled: bool = True
    trailing_stop_trigger_r: Decimal = Decimal("1.0")
    max_open_positions: int = 5
    max_daily_loss_pct: Decimal = Decimal("0.05")
    max_drawdown_pct: Decimal = Decimal("0.15")

    # ── EMA Crossover ─────────────────────────────────────────────────────────
    ema_fast: int = 9
    ema_slow: int = 21
    ema_signal: int = 50
    macd_fast: int = 12
    macd_slow: int = 26
    macd_signal: int = 9

    # ── Bollinger Reversion ───────────────────────────────────────────────────
    bb_period: int = 20
    bb_std: float = 2.0
    bb_rsi_period: int = 14
    bb_rsi_oversold: float = 30.0
    bb_rsi_overbought: float = 70.0

    # ── RSI Momentum ─────────────────────────────────────────────────────────
    rsi_period: int = 14
    rsi_bull_level: float = 55.0
    rsi_bear_level: float = 45.0

    # ── Execution ─────────────────────────────────────────────────────────────
    order_type: Literal["market", "limit"] = "market"
    limit_slippage_pct: Decimal = Decimal("0.001")
    loop_interval_seconds: int = 60

    # ── Data ──────────────────────────────────────────────────────────────────
    database_url: str = "sqlite+aiosqlite:///./algotrader.db"
    candle_warmup_bars: int = 200

    # ── Logging ───────────────────────────────────────────────────────────────
    log_level: str = "INFO"
    log_file: str = "logs/algotrader.log"

    @field_validator("symbols", mode="before")
    @classmethod
    def parse_symbols(cls, v: object) -> list[str]:
        if isinstance(v, str):
            return [s.strip() for s in v.split(",") if s.strip()]
        return v  # type: ignore[return-value]


# Singleton — import this everywhere instead of constructing a new instance.
settings = Settings()
