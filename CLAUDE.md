# CLAUDE.md — AlgoTrader

This file provides guidance for AI assistants (Claude and others) working in this repository. It documents the intended project structure, development conventions, and workflows.

---

## Project Overview

**AlgoTrader** is an algorithmic trading system. The goal is to provide a framework for backtesting, live trading, and strategy development across multiple asset classes and exchanges.

Key capabilities (planned/in-development):
- Strategy definition and backtesting engine
- Live trading execution via broker APIs
- Data ingestion and normalization pipeline
- Risk management and position sizing
- Performance analytics and reporting

---

## Repository Structure (Intended)

```
AlgoTrader/
├── CLAUDE.md                  # This file
├── README.md                  # Project overview and quickstart
├── pyproject.toml             # Python project metadata and dependencies
├── .env.example               # Template for environment variables
├── .gitignore
│
├── algotrader/                # Main Python package
│   ├── __init__.py
│   ├── strategies/            # Strategy definitions
│   │   ├── __init__.py
│   │   └── base.py            # Abstract base Strategy class
│   ├── backtest/              # Backtesting engine
│   │   ├── __init__.py
│   │   ├── engine.py
│   │   └── results.py
│   ├── data/                  # Data ingestion and normalization
│   │   ├── __init__.py
│   │   ├── feeds.py
│   │   └── providers/
│   ├── execution/             # Order execution and broker integration
│   │   ├── __init__.py
│   │   ├── broker.py          # Abstract Broker interface
│   │   └── brokers/
│   ├── risk/                  # Risk management
│   │   ├── __init__.py
│   │   └── manager.py
│   └── analytics/             # Performance metrics and reporting
│       ├── __init__.py
│       └── metrics.py
│
├── tests/                     # Test suite
│   ├── conftest.py
│   ├── unit/
│   └── integration/
│
├── scripts/                   # CLI utilities and one-off scripts
│
├── notebooks/                 # Jupyter notebooks for research/exploration
│
└── docs/                      # Extended documentation
```

---

## Technology Stack

| Layer | Technology |
|---|---|
| Language | Python 3.11+ |
| Package management | `uv` (preferred) or `pip` with `pyproject.toml` |
| Testing | `pytest` |
| Linting | `ruff` |
| Type checking | `mypy` |
| Data | `pandas`, `numpy` |
| Async execution | `asyncio` |
| Configuration | `pydantic-settings` + `.env` files |
| Notebooks | `jupyter` |

---

## Development Setup

```bash
# Clone and enter the repo
git clone <repo-url>
cd AlgoTrader

# Create and activate a virtual environment
python -m venv .venv
source .venv/bin/activate   # or .venv\Scripts\activate on Windows

# Install dependencies (editable mode)
pip install -e ".[dev]"
# or with uv:
uv sync

# Copy and configure environment variables
cp .env.example .env
# Edit .env with your API keys and settings

# Run tests
pytest

# Run linter
ruff check .

# Run type checker
mypy algotrader/
```

---

## Running the System

```bash
# Run a backtest
python -m algotrader.backtest --strategy my_strategy --start 2020-01-01 --end 2023-12-31

# Start live trading (paper mode)
python -m algotrader.execution --mode paper --strategy my_strategy

# Start live trading (live mode — use with extreme caution)
python -m algotrader.execution --mode live --strategy my_strategy
```

---

## Key Conventions

### Code Style

- Follow PEP 8. `ruff` is the enforced formatter and linter.
- Use type annotations on all function signatures.
- Prefer explicit imports over wildcard imports (`from module import *`).
- Use `pydantic` models for all configuration and data validation.
- Keep modules focused: one primary responsibility per file.

### Naming

- Classes: `PascalCase` (e.g., `MovingAverageCrossover`, `IBKRBroker`)
- Functions/methods/variables: `snake_case`
- Constants: `UPPER_SNAKE_CASE`
- Private members: prefix with `_` (e.g., `_calculate_signals`)

### Strategies

All strategies must subclass `algotrader.strategies.base.Strategy` and implement:
- `generate_signals(data: pd.DataFrame) -> pd.Series` — returns a signal series (+1 long, -1 short, 0 neutral)
- `name` property — unique string identifier

Do not put execution logic inside a strategy. Strategies only produce signals.

### Brokers / Execution

All broker integrations must implement `algotrader.execution.broker.Broker` (abstract interface). This keeps strategies decoupled from execution venues.

### Data

- All price data is normalized to OHLCV format with a `DatetimeIndex` (UTC).
- Never store raw API responses — always normalize through the data layer.
- Use `pandas.DataFrame` for timeseries; `pydantic` models for single-record data.

### Risk Management

- Never bypass the `RiskManager` when placing orders.
- Position sizing logic belongs in `algotrader/risk/`, not in strategies.

### Configuration and Secrets

- All secrets (API keys, tokens) go in `.env` and are loaded via `pydantic-settings`.
- Never hardcode secrets or commit `.env` to the repository.
- Provide `.env.example` with placeholder values for all required variables.

---

## Testing

```bash
# Run all tests
pytest

# Run with coverage
pytest --cov=algotrader --cov-report=term-missing

# Run only unit tests
pytest tests/unit/

# Run only integration tests (requires external services or test data)
pytest tests/integration/
```

### Test Conventions

- Unit tests must not make network calls or depend on external services. Use `pytest-mock` or `unittest.mock` to mock dependencies.
- Integration tests that require live broker connections should be marked `@pytest.mark.integration` and skipped by default in CI.
- Test file names mirror source: `algotrader/strategies/base.py` → `tests/unit/strategies/test_base.py`.
- Use `conftest.py` for shared fixtures (sample OHLCV data, mock brokers, etc.).
- Aim for >80% coverage on core modules (`backtest/`, `strategies/`, `risk/`).

---

## Git Workflow

- **Main branch**: `main` — always deployable, protected.
- **Feature branches**: `feature/<short-description>` (e.g., `feature/rsi-strategy`)
- **Bug fixes**: `fix/<short-description>`
- **Releases**: tagged as `v<major>.<minor>.<patch>`

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <short description>

[optional body]
```

Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`

Examples:
```
feat(strategies): add RSI mean-reversion strategy
fix(execution): handle partial fills correctly in IBKR broker
test(backtest): add edge-case tests for zero-volume days
docs(risk): document position sizing formulas
```

---

## Environment Variables

The following environment variables are expected (see `.env.example`):

| Variable | Description |
|---|---|
| `BROKER_API_KEY` | API key for the primary broker |
| `BROKER_API_SECRET` | API secret for the primary broker |
| `BROKER_MODE` | `paper` or `live` |
| `DATA_PROVIDER` | Data feed provider (e.g., `alpaca`, `yahoo`, `polygon`) |
| `DATA_PROVIDER_KEY` | API key for the data provider |
| `LOG_LEVEL` | Logging verbosity (`DEBUG`, `INFO`, `WARNING`, `ERROR`) |
| `DATABASE_URL` | SQLite/PostgreSQL connection string for storing trade history |

---

## Performance and Safety Guidelines

- **Never** deploy live trading changes without a successful backtest and paper trade period.
- **Always** enforce a maximum drawdown limit via `RiskManager` before going live.
- Log every order sent, filled, and cancelled with a timestamp.
- Use `Decimal` (not `float`) for all monetary amounts to avoid floating-point errors.
- Prefer async I/O for broker and data feed connections to avoid blocking the event loop.

---

## AI Assistant Notes

When working in this codebase:

1. **Read before writing** — always read existing files before modifying them.
2. **Keep strategies decoupled** — strategies should never import from `execution/` or `risk/`.
3. **Tests are required** — every new strategy, broker, or risk module needs corresponding tests.
4. **No hardcoded values** — trading parameters (thresholds, lookback windows, etc.) must be configurable via `pydantic` settings models, not hardcoded.
5. **Backtest first** — implement and validate in the backtest engine before wiring to live execution.
6. **Decimal for money** — use `from decimal import Decimal` for prices, quantities, and P&L.
7. **Respect the risk layer** — never generate orders that bypass `RiskManager.validate_order()`.
8. **Document assumptions** — strategies often rely on statistical assumptions; document them in the class docstring.
