"""Command-line interface for AlgoTrader."""

from __future__ import annotations

import asyncio
from decimal import Decimal
from pathlib import Path

import click

from algotrader.logger import logger


@click.group()
def main() -> None:
    """AlgoTrader — 24/7 algorithmic trading system."""


@main.command()
@click.option("--symbol", default=None, help="Override symbols (comma-separated)")
@click.option("--strategy", default=None, help="Override active strategy")
def trade(symbol: str | None, strategy: str | None) -> None:
    """Start the live 24/7 trading engine."""
    if symbol:
        import algotrader.config as cfg
        cfg.settings.symbols = [s.strip() for s in symbol.split(",")]
    if strategy:
        import algotrader.config as cfg
        cfg.settings.active_strategy = strategy  # type: ignore[assignment]

    from algotrader.execution.engine import ExecutionEngine
    engine = ExecutionEngine()
    asyncio.run(engine.start())


@main.command()
@click.argument("symbol")
@click.option("--strategy", default="ensemble", show_default=True)
@click.option("--balance", default=10000.0, show_default=True, help="Starting balance (USD)")
@click.option("--tf", default="1h", show_default=True, help="Candle timeframe")
@click.option("--bars", default=500, show_default=True, help="Number of historical bars")
@click.option("--save-csv", is_flag=True, help="Save equity curve to CSV")
def backtest(
    symbol: str,
    strategy: str,
    balance: float,
    tf: str,
    bars: int,
    save_csv: bool,
) -> None:
    """Run a backtest for a given symbol and strategy."""
    import ccxt  # type: ignore[import]

    import algotrader.config as cfg
    cfg.settings.timeframe = tf
    cfg.settings.candle_warmup_bars = bars

    from algotrader.backtest.engine import BacktestEngine
    from algotrader.analytics.reporter import PerformanceReporter
    from algotrader.strategies.ensemble import EnsembleStrategy
    from algotrader.strategies.ema_crossover import EMACrossoverStrategy
    from algotrader.strategies.bollinger_reversion import BollingerReversionStrategy
    from algotrader.strategies.rsi_momentum import RSIMomentumStrategy

    strategy_map = {
        "ensemble": EnsembleStrategy,
        "ema_crossover": EMACrossoverStrategy,
        "bollinger_reversion": BollingerReversionStrategy,
        "rsi_momentum": RSIMomentumStrategy,
    }

    strat_cls = strategy_map.get(strategy)
    if strat_cls is None:
        click.echo(f"Unknown strategy: {strategy}. Options: {list(strategy_map)}")
        raise SystemExit(1)

    click.echo(f"Fetching {bars} {tf} candles for {symbol}…")

    # Fetch data synchronously for backtest CLI
    exchange = ccxt.binance({"enableRateLimit": True})
    raw = exchange.fetch_ohlcv(symbol, timeframe=tf, limit=bars)
    import pandas as pd
    df = pd.DataFrame(raw, columns=["timestamp", "open", "high", "low", "close", "volume"])
    df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms", utc=True)
    df.set_index("timestamp", inplace=True)

    click.echo(f"Running {strategy} backtest on {len(df)} bars…\n")

    engine = BacktestEngine(strat_cls(), initial_balance=Decimal(str(balance)))
    results = engine.run(df, symbol)

    reporter = PerformanceReporter(results)
    reporter.print_summary()
    reporter.print_trade_log()

    if save_csv:
        reporter.save_equity_curve(f"{symbol.replace('/', '_')}_{strategy}_equity.csv")


@main.command()
def status() -> None:
    """Show current open positions from the trade database."""
    import asyncio
    import aiosqlite
    from algotrader.config import settings

    async def _show() -> None:
        db_path = settings.database_url.replace("sqlite+aiosqlite:///", "")
        try:
            async with aiosqlite.connect(db_path) as db:
                async with db.execute(
                    "SELECT symbol, direction, entry_price, quantity, strategy "
                    "FROM trades WHERE exit_time IS NULL ORDER BY id DESC"
                ) as cursor:
                    rows = await cursor.fetchall()
            if not rows:
                click.echo("No open positions.")
            else:
                click.echo(f"{'Symbol':<12} {'Dir':<6} {'Entry $':<12} {'Qty':<12} Strategy")
                for r in rows:
                    click.echo(f"{r[0]:<12} {r[1]:<6} {r[2]:<12} {r[3]:<12} {r[4]}")
        except Exception as exc:
            click.echo(f"Could not read database: {exc}")

    asyncio.run(_show())
