# AlgoTrader — Fundamental Stock Analysis Dashboard

A dark-themed, AlgoTrader-branded full-stack clone of
[stock-mvp.com](https://stock-mvp.com) built per
[`docs/StockMVP_PRD.md`](../docs/StockMVP_PRD.md): a stock analytics SPA showing deep
fundamental analysis for any US ticker across 10 tabs, using only free public APIs.

## Architecture

```
Browser → Next.js 14 (App Router, TypeScript, Tailwind, SWR, Zustand, Recharts)
            └── /app/api/* routes (node-cache TTL layer)
                  └── Python FastAPI service :8000 → yfinance · Finnhub · FMP · SEC · Quiver
```

If the Python service is unreachable, the API routes fall back to bundled
**mock data** (AAPL-shaped, deterministic per ticker) so the whole UI works
offline — responses are flagged with `"mock": true` and the header shows a
*Mock data* badge. Set `MOCK_FALLBACK=never` to disable.

## Tabs

| Tab | Route | Highlights |
|---|---|---|
| Summary | `/stock/:t/summary` | Company hero + 6 MVP cards (cash, valuation, growth, dividend, earnings quality, health) |
| Snapshot | `/stock/:t/snapshot` | Key ratio metric cards, 52-week range bar, analyst consensus bar |
| Social Feed | `/stock/:t/social` | News + Reddit feed with sentiment badges, filters, pagination |
| Compare | `/stock/:t/compare` | Up to 4 tickers, best metric highlighted green |
| Wall St Estimates | `/stock/:t/estimates` | Rating donut, price-target bar, EPS/revenue estimate tables |
| Profitability | `/stock/:t/profitability` | ROE/ROA/ROIC gauges, margins, 5-year margin trends |
| Solvency | `/stock/:t/solvency` | Risk gauges (D/E, Debt/EBITDA, interest cover), leverage history |
| Financials | `/stock/:t/financials` | Altman Z gauge, Piotroski 9-signal card, full statements (annual/quarterly) |
| Calculators | `/stock/:t/calculators` | Interactive DCF with sensitivity table, WACC, Simple Earnings Forecast |
| Insiders | `/stock/:t/insiders` | Ownership donut, top/institutional holders, insider + congressional trades |

## Quickstart

### 1. Frontend (works standalone with mock data)

```bash
cd stockmvp
npm install
npm run dev          # http://localhost:3000
```

### 2. Python data service (live data)

```bash
cd stockmvp/python
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # add FINNHUB_API_KEY, FMP_API_KEY, QUIVER_QUANT_KEY
uvicorn main:app --port 8000
```

### 3. Environment

```bash
cp .env.local.example .env.local   # in stockmvp/
```

## Verification

```bash
npm run typecheck   # strict TypeScript
npm run build       # production build
```

Key computed metrics live in `lib/compute.ts` (Altman Z-Score, Piotroski
F-Score, FCF, DCF, WACC) with the exact formulas from the PRD §12.
