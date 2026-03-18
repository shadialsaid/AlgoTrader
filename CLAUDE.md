# CLAUDE.md — AlgoTrader

This file provides guidance for AI assistants (Claude and others) working in this repository.

---

## Project Overview

**AlgoTrader** is a production-ready 24/7 algorithmic trading system for crypto markets.
It runs three proven strategies in a weighted ensemble, with a full risk management layer
that enforces stop-losses, drawdown guards, and position-sizing rules before every order.

Core capabilities:
- **Three live strategies** — EMA Crossover (trend), Bollinger Reversion (range), RSI Momentum
- **Ensemble engine** — ADX-based regime detection dynamically weights strategies
- **Risk management** — ATR stop-loss, fixed-fractional sizing, daily-loss + drawdown circuit-breakers, trailing stops
- **Backtesting engine** — event-driven walk-forward simulation with commission, slippage, and full metrics
- **Live 24/7 execution** — async `asyncio` loop via `ccxt` (Binance, Kraken, Bybit, etc.)
- **Trade journal** — SQLite persistence of every entry/exit
- **Rich CLI** — `algotrader trade`, `algotrader backtest`, `algotrader status`

---

## Repository Structure

```
AlgoTrader/
├── CLAUDE.md                          # This file
├── README.md                          # (add: project overview and quickstart)
├── pyproject.toml                     # Python package, deps, tool config
├── .env.example                       # All required env var templates
├── .gitignore
│
├── algotrader/
│   ├── __init__.py
│   ├── config.py                      # Pydantic Settings — single source of truth
│   ├── logger.py                      # Loguru setup (stderr + rotating file)
│   ├── cli.py                         # Click CLI: trade | backtest | status
│   │
│   ├── data/
│   │   ├── feed.py                    # Async OHLCV feed (ccxt) with warmup + cache
│   │   └── indicators.py             # Pure-function indicators (EMA, RSI, MACD, BB, ATR, ADX)
│   │
│   ├── strategies/
│   │   ├── base.py                    # Strategy ABC, Signal dataclass, SignalType enum
│   │   ├── ema_crossover.py           # EMA(9/21) + MACD + 50-EMA trend filter
│   │   ├── bollinger_reversion.py     # BB(20,2σ) + RSI mean-reversion
│   │   ├── rsi_momentum.py            # RSI mid-level cross + MACD histogram
│   │   └── ensemble.py               # Weighted vote with ADX regime detection
│   │
│   ├── risk/
│   │   └── manager.py                 # RiskManager: sizing, circuit-breakers, trailing stop
│   │
│   ├── backtest/
│   │   ├── engine.py                  # Walk-forward simulation (bar-by-bar)
│   │   └── results.py                 # BacktestResults: Sharpe, MDD, expectancy, etc.
│   │
│   ├── execution/
│   │   ├── broker.py                  # Abstract Broker interface
│   │   ├── ccxt_broker.py             # ccxt implementation (all exchanges)
│   │   └── engine.py                  # 24/7 async execution loop
│   │
│   ├── storage/
│   │   └── db.py                      # SQLite trade journal (aiosqlite)
│   │
│   └── analytics/
│       └── reporter.py                # Rich console report + CSV equity curve
│
└── tests/
    ├── conftest.py                    # Shared fixtures (synthetic OHLCV data)
    ├── unit/
    │   ├── test_indicators.py
    │   ├── test_strategies.py
    │   ├── test_risk_manager.py
    │   └── test_backtest.py
    └── integration/
        └── test_data_feed.py          # Requires network (@pytest.mark.integration)
```

---

## Technology Stack

| Layer | Technology |
|---|---|
| Language | Python 3.11+ |
| Package management | `pip` with `pyproject.toml` |
| Exchange connectivity | `ccxt` (async) |
| Data processing | `pandas`, `numpy` |
| Configuration | `pydantic-settings` + `.env` |
| Async runtime | `asyncio` |
| Database | `aiosqlite` (SQLite) |
| CLI | `click` |
| Console output | `rich` |
| Logging | `loguru` |
| Testing | `pytest`, `pytest-asyncio` |
| Linting | `ruff` |
| Type checking | `mypy` |

---

## Development Setup

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env
# Edit .env — set EXCHANGE_SANDBOX=true to use testnet/paper mode
```

---

## Running

```bash
# Run a backtest (fetches live historical data from Binance)
algotrader backtest BTC/USDT --strategy ensemble --bars 500 --save-csv

# Start live trading (paper mode by default via EXCHANGE_SANDBOX=true)
algotrader trade

# Check open positions in the database
algotrader status
```

---

## Testing

```bash
# Unit tests only (no network required)
pytest tests/unit/ -v

# With coverage
pytest tests/unit/ --cov=algotrader --cov-report=term-missing

# Integration tests (require internet)
pytest -m integration -v
```

---

## Key Conventions

### Architecture Rules

1. **Strategies are stateless** — `generate_signal(df, symbol) → Signal` only.
   No position state, no order placement, no imports from `execution/` or `risk/`.

2. **Every order goes through RiskManager** — the execution engine calls
   `risk.validate_and_size(signal, price)` before any order is placed.
   Never bypass this.

3. **Decimal for all monetary values** — use `from decimal import Decimal` for
   prices, quantities, P&L. Never use `float` for money.

4. **Async throughout** — all I/O (data feed, broker, DB) is `async/await`.
   Never block the event loop.

5. **All config via settings** — no hardcoded strategy parameters. All tunable
   values (EMA periods, ATR multiplier, etc.) live in `algotrader/config.py`
   and are loaded from environment variables.

### Strategy Signals

`Signal` fields:
- `signal_type`: `LONG | SHORT | CLOSE_LONG | CLOSE_SHORT | HOLD`
- `price`: suggested entry (None = market)
- `stop_loss`: **required** for entry signals — RiskManager rejects entries without one
- `take_profit`: auto-calculated from R:R ratio if omitted
- `confidence`: 0.0–1.0 — used by EnsembleStrategy for weighted voting

### Risk Management Key Numbers (defaults, all configurable)

| Guard | Default |
|---|---|
| Risk per trade | 1% of balance |
| Max single position | 10% of balance |
| ATR stop multiplier | 1.5× ATR |
| Take profit R:R | 2:1 |
| Max open positions | 5 |
| Daily loss circuit-breaker | 5% |
| Drawdown circuit-breaker | 15% |
| Trailing stop trigger | 1R of profit |

### Naming Conventions

- Classes: `PascalCase` — `EMACrossoverStrategy`, `RiskManager`
- Functions/variables: `snake_case`
- Constants: `UPPER_SNAKE_CASE`
- Private members: `_underscore_prefix`

### Commit Messages (Conventional Commits)

```
feat(strategies): add VWAP momentum strategy
fix(risk): trailing stop not updating on SHORT positions
test(backtest): add drawdown edge-case test
refactor(data): simplify indicator return types
```

---

## Adding a New Strategy

1. Create `algotrader/strategies/my_strategy.py` subclassing `Strategy`.
2. Implement `name` property (unique string) and `generate_signal(df, symbol)`.
3. Always return a `Signal` — entry signals **must** include `stop_loss`.
4. Add the class to `algotrader/strategies/__init__.py`.
5. Register it in the `_STRATEGY_MAP` in `algotrader/execution/engine.py`.
6. Register it in the `strategy_map` in `algotrader/cli.py`.
7. Optionally add it to `EnsembleStrategy` with appropriate weights.
8. Add tests in `tests/unit/test_strategies.py`.

---

## Adding a New Exchange

1. Create `algotrader/execution/brokers/my_exchange_broker.py` subclassing `Broker`.
2. Implement all abstract methods: `get_balance`, `place_market_order`, `place_limit_order`,
   `cancel_order`, `get_open_orders`, `close`.
3. The `CcxtBroker` already covers 100+ exchanges — only create a custom broker for
   exchanges not supported by ccxt or requiring special API handling.

---

## Safety Checklist Before Going Live

- [ ] Set `EXCHANGE_SANDBOX=false` only after successful paper trading
- [ ] Verify `MAX_DRAWDOWN_PCT` and `MAX_DAILY_LOSS_PCT` are set conservatively
- [ ] Confirm `RISK_PER_TRADE` is ≤ 2%
- [ ] Run `algotrader backtest` on at least 1 year of data
- [ ] Review `algotrader status` to confirm no stale open positions in DB
- [ ] Monitor logs (`LOG_FILE`) for veto messages and errors

---

## AI Assistant Notes

1. **Read before editing** — always read the target file before modifying it.
2. **No new dependencies without updating `pyproject.toml`**.
3. **Test every new strategy and risk change** — add to `tests/unit/`.
4. **Never hardcode secrets** — use `settings` from `algotrader.config`.
5. **Preserve the strategy ↔ risk ↔ execution separation** — see Architecture Rules above.
6. **Use `Decimal`, not `float`, for money** — this is critical for correctness.
7. **Exit signals always pass risk** — only entry signals go through `validate_and_size`.
8. **Document statistical assumptions** in strategy class docstrings.
