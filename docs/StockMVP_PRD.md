# StockMVP — Product Requirements Document (PRD)

> **Purpose of this document:** Feed directly to Claude (or another LLM) to build a full-stack stock analytics web application. Every section includes exact API calls, data shapes, component names, and acceptance criteria so the model can generate production-ready code without ambiguity.

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Tech Stack](#2-tech-stack)
3. [Project Structure](#3-project-structure)
4. [Data Sources & API Reference](#4-data-sources--api-reference)
5. [Backend — API Routes](#5-backend--api-routes)
6. [Frontend — Component Tree](#6-frontend--component-tree)
7. [Tab Specifications](#7-tab-specifications)
   - 7.1 [Summary](#71-summary-tab)
   - 7.2 [Snapshot](#72-snapshot-tab)
   - 7.3 [Social Feed](#73-social-feed-tab)
   - 7.4 [Compare](#74-compare-tab)
   - 7.5 [Wall St Estimates](#75-wall-st-estimates-tab)
   - 7.6 [Profitability](#76-profitability-tab)
   - 7.7 [Solvency](#77-solvency-tab)
   - 7.8 [Financials](#78-financials-tab)
   - 7.9 [Calculators](#79-calculators-tab)
   - 7.10 [Insiders](#710-insiders-tab)
8. [Global Components](#8-global-components)
9. [State Management](#9-state-management)
10. [Caching Strategy](#10-caching-strategy)
11. [UX & Design System](#11-ux--design-system)
12. [Computed Metrics](#12-computed-metrics)
13. [Acceptance Criteria](#13-acceptance-criteria)
14. [Environment Variables](#14-environment-variables)

---

## 1. Product Overview

Build a stock analytics single-page application (SPA) that replicates and improves upon [StockMVP](https://stock-mvp.com). The app shows deep fundamental analysis for any publicly traded US stock, organized across 10 tabs. All data comes from **free public APIs** — no paid subscriptions required.

### Goals

- **Primary:** Let a user type any US stock ticker and see a complete fundamental analysis dashboard
- **Secondary:** Expose all computed metrics (Altman Z-Score, Piotroski F-Score, ROIC, DCF) that most free tools hide behind paywalls
- **Non-goal:** Real-time trading, order execution, portfolio tracking

### URL Pattern

```
/stock/:ticker/summary
/stock/:ticker/snapshot
/stock/:ticker/social
/stock/:ticker/compare
/stock/:ticker/estimates
/stock/:ticker/profitability
/stock/:ticker/solvency
/stock/:ticker/financials
/stock/:ticker/calculators
/stock/:ticker/insiders
```

---

## 2. Tech Stack

### Frontend
| Layer | Choice | Reason |
|-------|--------|--------|
| Framework | **Next.js 14** (App Router) | SSR for SEO, file-based routing, API routes |
| Language | **TypeScript** | Type safety for financial data shapes |
| Styling | **Tailwind CSS** | Utility-first, fast iteration |
| Charts | **Recharts** | React-native, composable, free |
| State | **Zustand** | Lightweight, no boilerplate |
| Data fetching | **SWR** | Auto-revalidation, cache, loading states |
| Icons | **Lucide React** | Clean financial icons |

### Backend (Next.js API Routes)
| Layer | Choice |
|-------|--------|
| Runtime | Node.js (Next.js API routes under `/app/api/`) |
| Cache | **node-cache** (in-memory) or **Redis** (production) |
| HTTP client | **axios** |
| Python bridge | **child_process** spawning Python script for yfinance |

### Python (data layer)
```
python >= 3.10
yfinance >= 0.2.40
pandas >= 2.0
finnhub-python >= 2.4
requests >= 2.31
```

> **Why Python for data?** yfinance is a Python library with no official Node.js equivalent. Run it as a subprocess called from Next.js API routes, or deploy it as a separate FastAPI microservice.

### Recommended Architecture

```
Browser → Next.js Frontend → Next.js API Routes → Python FastAPI → [yfinance, Finnhub, FMP, SEC EDGAR]
                                                 ↕
                                            node-cache / Redis
```

---

## 3. Project Structure

```
stockmvp/
├── app/
│   ├── layout.tsx                  # Root layout with sticky header
│   ├── page.tsx                    # Home / search landing
│   ├── stock/
│   │   └── [ticker]/
│   │       ├── layout.tsx          # Stock layout: StickyHeader + TabNav
│   │       ├── summary/page.tsx
│   │       ├── snapshot/page.tsx
│   │       ├── social/page.tsx
│   │       ├── compare/page.tsx
│   │       ├── estimates/page.tsx
│   │       ├── profitability/page.tsx
│   │       ├── solvency/page.tsx
│   │       ├── financials/page.tsx
│   │       ├── calculators/page.tsx
│   │       └── insiders/page.tsx
│   └── api/
│       └── stock/
│           ├── [ticker]/
│           │   ├── profile/route.ts
│           │   ├── price/route.ts
│           │   ├── financials/route.ts
│           │   ├── ratios/route.ts
│           │   ├── estimates/route.ts
│           │   ├── news/route.ts
│           │   ├── ownership/route.ts
│           │   └── scores/route.ts   # Altman Z, Piotroski
│           └── search/route.ts
├── components/
│   ├── layout/
│   │   ├── StickyHeader.tsx
│   │   ├── TabNav.tsx
│   │   └── SearchBar.tsx
│   ├── cards/
│   │   ├── MetricCard.tsx
│   │   ├── MVPCard.tsx
│   │   └── StatRow.tsx
│   ├── charts/
│   │   ├── LineChart.tsx
│   │   ├── BarChart.tsx
│   │   ├── DonutChart.tsx
│   │   └── GaugeChart.tsx
│   ├── tables/
│   │   ├── DataTable.tsx
│   │   └── CompareTable.tsx
│   └── ui/
│       ├── Skeleton.tsx
│       ├── Badge.tsx
│       ├── Tooltip.tsx
│       └── ErrorState.tsx
├── lib/
│   ├── api.ts                      # SWR fetcher + API client
│   ├── formatters.ts               # formatNumber, formatPct, formatDate
│   ├── compute.ts                  # Altman Z, Piotroski, DCF, WACC
│   └── constants.ts                # Tab config, color palette
├── python/
│   ├── main.py                     # FastAPI app
│   ├── fetchers/
│   │   ├── yfinance_fetcher.py
│   │   ├── finnhub_fetcher.py
│   │   ├── fmp_fetcher.py
│   │   └── sec_fetcher.py
│   └── requirements.txt
├── store/
│   └── stockStore.ts               # Zustand store
├── types/
│   └── stock.ts                    # All TypeScript interfaces
└── .env.local
```

---

## 4. Data Sources & API Reference

### 4.1 Source Summary

| ID | Name | Base URL | Auth | Free Limit |
|----|------|----------|------|-----------|
| `YF` | yfinance (Python) | Yahoo Finance (unofficial) | None | ~2000 req/hr |
| `FH` | Finnhub | `https://finnhub.io/api/v1` | `?token=API_KEY` | 60 req/min |
| `AV` | Alpha Vantage | `https://www.alphavantage.co/query` | `&apikey=KEY` | 25 req/day |
| `FMP` | Financial Modeling Prep | `https://financialmodelingprep.com/api/v3` | `?apikey=KEY` | 250 req/day |
| `SEC` | SEC EDGAR | `https://data.sec.gov` | User-Agent header | 10 req/sec |
| `QQ` | Quiver Quantitative | `https://api.quiverquant.com/beta` | Bearer token | 100 req/day |
| `REDDIT` | Reddit PRAW | Reddit OAuth | OAuth app | 60 req/min |

### 4.2 Python FastAPI — Endpoint Map

All Python endpoints are called by Next.js API routes. Python service runs on `http://localhost:8000`.

```python
# python/main.py skeleton
from fastapi import FastAPI
app = FastAPI()

@app.get("/profile/{ticker}")        # yfinance Ticker.info
@app.get("/financials/{ticker}")     # yfinance Ticker.financials, balance_sheet, cashflow
@app.get("/ratios/{ticker}")         # Computed + FMP /key-metrics
@app.get("/scores/{ticker}")         # Altman Z + Piotroski (computed from yfinance)
@app.get("/estimates/{ticker}")      # Finnhub recommendations + FMP analyst estimates
@app.get("/news/{ticker}")           # Finnhub company_news
@app.get("/ownership/{ticker}")      # yfinance major_holders + institutional_holders
@app.get("/congressional/{ticker}")  # Quiver Quantitative
@app.get("/search")                  # yfinance search via Ticker validate
```

---

## 5. Backend — API Routes

Each Next.js API route calls the Python service and caches the response.

### Pattern for all routes

```typescript
// app/api/stock/[ticker]/profile/route.ts
import { NextRequest, NextResponse } from 'next/server'
import NodeCache from 'node-cache'

const cache = new NodeCache({ stdTTL: 3600 }) // 1 hour default

export async function GET(req: NextRequest, { params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const cached = cache.get(ticker)
  if (cached) return NextResponse.json(cached)

  const res = await fetch(`${process.env.PYTHON_API_URL}/profile/${ticker}`)
  const data = await res.json()
  cache.set(ticker, data)
  return NextResponse.json(data)
}
```

### Route → TTL → Python endpoint

| Next.js Route | TTL | Python Endpoint | Notes |
|--------------|-----|----------------|-------|
| `/api/stock/[ticker]/profile` | 24h | `/profile/{ticker}` | Company info, description |
| `/api/stock/[ticker]/price` | 15min | `/price/{ticker}` | Current price + change |
| `/api/stock/[ticker]/financials` | 24h | `/financials/{ticker}` | IS, BS, CF statements |
| `/api/stock/[ticker]/ratios` | 24h | `/ratios/{ticker}` | All key ratios |
| `/api/stock/[ticker]/scores` | 24h | `/scores/{ticker}` | Altman Z, Piotroski |
| `/api/stock/[ticker]/estimates` | 4h | `/estimates/{ticker}` | Analyst data |
| `/api/stock/[ticker]/news` | 30min | `/news/{ticker}` | Latest 20 articles |
| `/api/stock/[ticker]/ownership` | 24h | `/ownership/{ticker}` | Holders + percentages |

---

## 6. Frontend — Component Tree

```
app/stock/[ticker]/layout.tsx
├── StickyHeader                    # price bar + market cap
│   ├── CompanyBadge (logo, name, ticker, exchange)
│   ├── PriceBadge (price, % change — polls every 60s)
│   └── MarketCapBadge
├── TabNav                          # 10 tabs, active underline
│   └── TabItem × 10
└── {children}                      # active tab page

StickyHeader uses: useSWR('/api/stock/[ticker]/price', { refreshInterval: 60000 })
TabNav reads: usePathname() to determine active tab
```

---

## 7. Tab Specifications

---

### 7.1 Summary Tab

**Route:** `/stock/:ticker/summary`  
**Data hook:** `useSWR('/api/stock/${ticker}/profile')` + `useSWR('/api/stock/${ticker}/ratios')`

#### Layout

```
<CompanyHero>
  logo | name | ticker | exchange | sector | Follow button
  CEO | Employees | IPO date
  Description (300 chars + "Read more" expand)
</CompanyHero>

<MVPCardGrid>   ← 6 cards in 2×3 grid (or 3×2 on mobile)
  CashGenerationCard
  ValuationCard
  GrowthCard
  DividendCard
  EarningsQualityCard
  FinancialHealthCard
</MVPCardGrid>
```

#### MVP Cards — data mapping

| Card | Metrics | Source field |
|------|---------|-------------|
| Cash Generation | Operating CF, Free CF | `cashflow["Operating Cash Flow"]`, `FCF = OCF - CapEx` |
| Valuation | P/E, P/B, EV/EBITDA | `info.trailingPE`, `info.priceToBook`, `info.enterpriseToEbitda` |
| Growth | Revenue YoY%, EPS YoY% | Computed from `financials["Total Revenue"]` |
| Dividend | Yield, Payout Ratio | `info.dividendYield`, `info.payoutRatio` |
| Earnings Quality | EPS, Accrual Ratio | `info.trailingEps`, computed from BS + IS |
| Financial Health | Debt/Equity, Altman Z | `info.debtToEquity / 100`, computed Z-Score |

#### TypeScript interfaces

```typescript
interface CompanyProfile {
  ticker: string
  name: string
  logo: string           // URL from Finnhub
  exchange: string
  sector: string
  industry: string
  ceo: string
  employees: number
  ipoDate: string        // ISO date string
  description: string
  website: string
}

interface MVPCardData {
  cashGeneration: { ocf: number; fcf: number }
  valuation:      { pe: number | null; pb: number | null; evEbitda: number | null }
  growth:         { revenueYoY: number; epsYoY: number }
  dividend:       { yield: number | null; payoutRatio: number | null }
  earningsQuality:{ eps: number; accrualRatio: number }
  financialHealth:{ debtToEquity: number; altmanZ: number }
}
```

#### Python fetcher

```python
# python/fetchers/yfinance_fetcher.py
import yfinance as yf

def get_profile(ticker: str) -> dict:
    t = yf.Ticker(ticker)
    info = t.info
    officers = info.get("companyOfficers", [{}])
    return {
        "ticker":      ticker,
        "name":        info.get("longName", ""),
        "exchange":    info.get("exchange", ""),
        "sector":      info.get("sector", ""),
        "industry":    info.get("industry", ""),
        "ceo":         next((o["name"] for o in officers if "CEO" in o.get("title", "")), officers[0].get("name", "") if officers else ""),
        "employees":   info.get("fullTimeEmployees"),
        "ipoDate":     info.get("firstTradeDateEpochUtc"),
        "description": info.get("longBusinessSummary", ""),
        "website":     info.get("website", ""),
        "currentPrice":info.get("currentPrice") or info.get("regularMarketPrice"),
        "marketCap":   info.get("marketCap"),
        "trailingPE":  info.get("trailingPE"),
        "priceToBook": info.get("priceToBook"),
        "evToEbitda":  info.get("enterpriseToEbitda"),
        "dividendYield": info.get("dividendYield"),
        "payoutRatio": info.get("payoutRatio"),
        "debtToEquity": (info.get("debtToEquity") or 0) / 100,
        "returnOnEquity": info.get("returnOnEquity"),
        "returnOnAssets": info.get("returnOnAssets"),
        "trailingEps":  info.get("trailingEps"),
        "grossMargins":    info.get("grossMargins"),
        "operatingMargins":info.get("operatingMargins"),
        "profitMargins":   info.get("profitMargins"),
        "currentRatio":    info.get("currentRatio"),
        "quickRatio":      info.get("quickRatio"),
        "beta":            info.get("beta"),
        "sharesOutstanding": info.get("sharesOutstanding"),
        "floatShares":       info.get("floatShares"),
    }
```

---

### 7.2 Snapshot Tab

**Route:** `/stock/:ticker/snapshot`  
**Data hook:** `useSWR('/api/stock/${ticker}/profile')` (same profile call, cached)

#### Layout

```
<SnapshotGrid>   ← 2-column grid of MetricCards
  MetricCard("P/E Ratio",       trailingPE)
  MetricCard("P/B Ratio",       priceToBook)
  MetricCard("EV/EBITDA",       evToEbitda)
  MetricCard("Beta",            beta)
  MetricCard("Dividend Yield",  dividendYield, format=pct)
  MetricCard("Payout Ratio",    payoutRatio, format=pct)
  MetricCard("Gross Margin",    grossMargins, format=pct)
  MetricCard("Net Margin",      profitMargins, format=pct)
  MetricCard("Current Ratio",   currentRatio)
  MetricCard("Quick Ratio",     quickRatio)
  <FiftyTwoWeekBar high={} low={} current={} />
  <AnalystConsensusBar />   ← from /estimates endpoint
</SnapshotGrid>
```

#### FiftyTwoWeekBar component

```tsx
// Shows a range bar: LOW ──●────────── HIGH
// ● position = (current - low) / (high - low) * 100%
interface FiftyTwoWeekBarProps {
  high: number
  low: number
  current: number
}
```

---

### 7.3 Social Feed Tab

**Route:** `/stock/:ticker/social`  
**Data hook:** `useSWR('/api/stock/${ticker}/news', { refreshInterval: 1800000 })`

#### Layout

```
<SocialFeed>
  <FilterRow>  All | News | Reddit  </FilterRow>
  <ArticleList>
    <ArticleCard
      headline="..."
      source="Reuters"
      datetime="2h ago"
      url="..."
      sentiment="bullish"    ← from Finnhub sentiment field
    />
    × n (paginate 20 at a time)
  </ArticleList>
</SocialFeed>
```

#### Python fetcher

```python
# python/fetchers/finnhub_fetcher.py
import finnhub, datetime

client = finnhub.Client(api_key=FINNHUB_KEY)

def get_news(ticker: str, days: int = 7) -> list[dict]:
    today    = datetime.date.today().isoformat()
    from_dt  = (datetime.date.today() - datetime.timedelta(days)).isoformat()
    articles = client.company_news(ticker, _from=from_dt, to=today)
    return [{
        "headline": a["headline"],
        "summary":  a.get("summary", ""),
        "source":   a["source"],
        "url":      a["url"],
        "datetime": a["datetime"],   # Unix timestamp
        "sentiment": a.get("sentiment", "neutral"),  # finnhub sentiment: positive/negative/neutral
        "type": "news"
    } for a in articles[:40]]
```

#### Sentiment badge colors

```typescript
const SENTIMENT_COLORS = {
  positive: 'bg-green-100 text-green-800',
  negative: 'bg-red-100 text-red-800',
  neutral:  'bg-gray-100 text-gray-600',
}
```

---

### 7.4 Compare Tab

**Route:** `/stock/:ticker/compare`  
**Data hook:** Multiple SWR calls, one per comparison ticker

#### Layout

```
<ComparePage>
  <TickerInput placeholder="Add ticker to compare (e.g. MSFT)" onAdd={addTicker} />
  <CompareTable
    tickers={[baseTicker, ...comparisonTickers]}   // max 4 total
    metrics={COMPARE_METRICS}
  />
</ComparePage>
```

#### COMPARE_METRICS constant

```typescript
const COMPARE_METRICS = [
  { label: 'Price',           key: 'currentPrice',     format: 'currency' },
  { label: 'Market Cap',      key: 'marketCap',        format: 'large' },
  { label: 'P/E Ratio',       key: 'trailingPE',       format: 'number', highlight: 'low' },
  { label: 'P/B Ratio',       key: 'priceToBook',      format: 'number', highlight: 'low' },
  { label: 'EV/EBITDA',       key: 'evToEbitda',       format: 'number', highlight: 'low' },
  { label: 'Revenue Growth',  key: 'revenueYoY',       format: 'pct',    highlight: 'high' },
  { label: 'Net Margin',      key: 'profitMargins',    format: 'pct',    highlight: 'high' },
  { label: 'ROE',             key: 'returnOnEquity',   format: 'pct',    highlight: 'high' },
  { label: 'Debt/Equity',     key: 'debtToEquity',     format: 'number', highlight: 'low' },
  { label: 'Dividend Yield',  key: 'dividendYield',    format: 'pct',    highlight: 'high' },
  { label: 'Beta',            key: 'beta',             format: 'number' },
]
// highlight: 'high' = green the best (highest), 'low' = green the best (lowest)
```

---

### 7.5 Wall St Estimates Tab

**Route:** `/stock/:ticker/estimates`  
**Data hook:** `useSWR('/api/stock/${ticker}/estimates', { refreshInterval: 14400000 })`

#### Layout

```
<EstimatesPage>
  <ConsensusBlock>
    <RatingDonut  strongBuy={} buy={} hold={} sell={} strongSell={} />
    <TargetPriceBar low={} mean={} high={} current={} />
  </ConsensusBlock>

  <EstimatesTable title="EPS Estimates">
    | Period | Low | Mean | High | Actual (if past) |
  </EstimatesTable>

  <EstimatesTable title="Revenue Estimates">
    | Period | Low | Mean | High | Actual (if past) |
  </EstimatesTable>

  <RevisionTrend  upgrades={} downgrades={} period="Last 30 days" />
</EstimatesPage>
```

#### Python fetcher

```python
def get_estimates(ticker: str) -> dict:
    # Finnhub
    reco    = client.recommendation_trends(ticker)
    target  = client.price_target(ticker)
    # FMP
    import requests
    fmp_url = f"https://financialmodelingprep.com/api/v3/analyst-estimates/{ticker}?apikey={FMP_KEY}"
    fmp     = requests.get(fmp_url).json()

    latest_reco = reco[0] if reco else {}
    return {
        "consensus": {
            "strongBuy":  latest_reco.get("strongBuy", 0),
            "buy":        latest_reco.get("buy", 0),
            "hold":       latest_reco.get("hold", 0),
            "sell":       latest_reco.get("sell", 0),
            "strongSell": latest_reco.get("strongSell", 0),
        },
        "priceTarget": {
            "low":    target.get("targetLow"),
            "mean":   target.get("targetMean"),
            "high":   target.get("targetHigh"),
            "median": target.get("targetMedian"),
        },
        "epsEstimates":     fmp[:4] if fmp else [],   # FMP returns list of annual estimates
        "revenueEstimates": fmp[:4] if fmp else [],
    }
```

---

### 7.6 Profitability Tab

**Route:** `/stock/:ticker/profitability`  
**Data hook:** `useSWR('/api/stock/${ticker}/ratios')`

#### Layout

```
<ProfitabilityPage>
  <MetricRow>
    <GaugeCard label="ROE"   value={roe}  benchmark={sectorROE}  unit="%" />
    <GaugeCard label="ROA"   value={roa}  benchmark={sectorROA}  unit="%" />
    <GaugeCard label="ROIC"  value={roic} benchmark={10}         unit="%" />
  </MetricRow>

  <MetricRow>
    <MetricCard label="Gross Margin"     value={grossMargin}     format="pct" />
    <MetricCard label="Operating Margin" value={operatingMargin} format="pct" />
    <MetricCard label="Net Margin"       value={netMargin}       format="pct" />
  </MetricRow>

  <TimeSeriesChart
    title="Margin Trends (5 Year)"
    series={[
      { name: 'Gross Margin',     data: grossMarginHistory },
      { name: 'Operating Margin', data: operatingMarginHistory },
      { name: 'Net Margin',       data: netMarginHistory },
    ]}
    xKey="year"
    yFormat="pct"
  />
</ProfitabilityPage>
```

#### Python fetcher

```python
def get_ratios(ticker: str) -> dict:
    t    = yf.Ticker(ticker)
    info = t.info
    fi   = t.financials          # columns = dates (most recent first)
    bs   = t.balance_sheet
    cf   = t.cashflow

    # ROIC from FMP (most reliable free source)
    roic_data = requests.get(
        f"https://financialmodelingprep.com/api/v3/key-metrics/{ticker}?limit=5&apikey={FMP_KEY}"
    ).json()

    # Build 5-year history
    years = [str(d.year) for d in fi.columns]
    revenue_vals = fi.loc["Total Revenue"].tolist() if "Total Revenue" in fi.index else []
    net_income_vals = fi.loc["Net Income"].tolist() if "Net Income" in fi.index else []
    gross_profit_vals = fi.loc["Gross Profit"].tolist() if "Gross Profit" in fi.index else []

    def safe_div(a, b):
        try: return round(a / b, 4) if b and b != 0 else None
        except: return None

    gross_margin_hist    = [safe_div(g, r) for g, r in zip(gross_profit_vals, revenue_vals)]
    net_margin_hist      = [safe_div(n, r) for n, r in zip(net_income_vals, revenue_vals)]

    return {
        "roe":  info.get("returnOnEquity"),
        "roa":  info.get("returnOnAssets"),
        "roic": roic_data[0].get("roic") if roic_data else None,
        "grossMargin":     info.get("grossMargins"),
        "operatingMargin": info.get("operatingMargins"),
        "netMargin":       info.get("profitMargins"),
        "history": {
            "years":              years,
            "revenue":            revenue_vals,
            "netIncome":          net_income_vals,
            "grossMarginHistory": gross_margin_hist,
            "netMarginHistory":   net_margin_hist,
        }
    }
```

---

### 7.7 Solvency Tab

**Route:** `/stock/:ticker/solvency`  
**Data hook:** `useSWR('/api/stock/${ticker}/ratios')` (same endpoint as Profitability, extends the response)

#### Layout

```
<SolvencyPage>
  <MetricRow>
    <RiskGauge label="Debt/Equity"   value={de}  thresholds={[1, 2]}     low="Safe" high="Risky" />
    <RiskGauge label="Debt/EBITDA"   value={debitda} thresholds={[2, 4]} low="Safe" high="Risky" />
    <RiskGauge label="Interest Cover" value={ic} thresholds={[3, 1.5]}   low="Risky" high="Safe" reverse />
  </MetricRow>

  <MetricRow>
    <MetricCard label="Current Ratio" value={cr} />
    <MetricCard label="Quick Ratio"   value={qr} />
  </MetricRow>

  <TimeSeriesChart
    title="Leverage History (5 Year)"
    series={[{ name: 'Debt/Equity', data: deHistory }]}
    xKey="year"
  />
</SolvencyPage>
```

#### RiskGauge thresholds

```typescript
// Green < thresholds[0], Amber < thresholds[1], Red >= thresholds[1]
// For Interest Coverage: reverse=true flips the logic (higher = better)
```

---

### 7.8 Financials Tab

**Route:** `/stock/:ticker/financials`  
**Data hook:** `useSWR('/api/stock/${ticker}/financials')` + `useSWR('/api/stock/${ticker}/scores')`

#### Layout

```
<FinancialsPage>
  <ScoresRow>
    <ZScoreGauge   score={altmanZ}    zones={[{max:1.81,'Distress'},{max:2.99,'Grey Zone'},{max:Inf,'Safe'}]} />
    <PiotroskiCard score={piotroski}  max={9} breakdown={piotroskiBreakdown} />
  </ScoresRow>

  <TimeSeriesChart
    title="Revenue & Net Income (5 Year)"
    series={[
      { name: 'Revenue',    data: revenueHistory,   type: 'bar' },
      { name: 'Net Income', data: netIncomeHistory,  type: 'line' },
    ]}
    xKey="year"
    yFormat="currency-large"
  />

  <FinancialStatement
    title="Income Statement"
    data={incomeStatement}    // { rows: [{label, annual:[...], quarterly:[...]}] }
    toggles={['Annual','Quarterly']}
  />

  <FinancialStatement title="Balance Sheet"  data={balanceSheet} />
  <FinancialStatement title="Cash Flow"      data={cashFlow} />
</FinancialsPage>
```

#### Python fetcher — full financial statements

```python
def get_financials(ticker: str) -> dict:
    t  = yf.Ticker(ticker)
    fi = t.financials            # Annual income statement
    bs = t.balance_sheet         # Annual balance sheet
    cf = t.cashflow              # Annual cash flow
    fi_q = t.quarterly_financials
    bs_q = t.quarterly_balance_sheet
    cf_q = t.quarterly_cashflow

    def df_to_rows(df):
        if df is None or df.empty:
            return []
        rows = []
        cols = [str(c.date()) for c in df.columns]
        for idx in df.index:
            rows.append({
                "label": idx,
                "values": {col: (None if pd.isna(v) else int(v)) for col, v in zip(cols, df.loc[idx].tolist())}
            })
        return {"columns": cols, "rows": rows}

    return {
        "annual": {
            "incomeStatement": df_to_rows(fi),
            "balanceSheet":    df_to_rows(bs),
            "cashFlow":        df_to_rows(cf),
        },
        "quarterly": {
            "incomeStatement": df_to_rows(fi_q),
            "balanceSheet":    df_to_rows(bs_q),
            "cashFlow":        df_to_rows(cf_q),
        },
    }
```

---

### 7.9 Calculators Tab

**Route:** `/stock/:ticker/calculators`  
**Data hook:** `useSWR('/api/stock/${ticker}/ratios')` + `useSWR('/api/stock/${ticker}/financials')`

Three sub-tabs rendered as pills: **DCF Model | WACC Calculator | SEF**

#### 7.9.1 DCF Model

```
<DCFCalculator>
  <InputPanel>
    <Slider label="Revenue Growth Rate (Y1-5)" min={-20} max={50} step={1} default={computed_5yr_avg} />
    <Slider label="Terminal Growth Rate"        min={0}   max={5}  step={0.1} default={2.5} />
    <Slider label="Discount Rate (WACC)"        min={5}   max={20} step={0.5} default={computed_wacc} />
    <Slider label="Projection Years"            min={5}   max={10} step={1}   default={5} />
    <Slider label="Terminal Multiple (EV/EBITDA)" min={5} max={30} step={1}   default={15} />
  </InputPanel>
  <OutputPanel>
    <IntrinsicValue value={dcfResult.intrinsicValue} currentPrice={price} />
    <MarginOfSafety pct={dcfResult.marginOfSafety} />
    <SensitivityTable growthRates={[...]} discountRates={[...]} />
  </OutputPanel>
</DCFCalculator>
```

#### DCF computation (run client-side in TypeScript)

```typescript
// lib/compute.ts
export function computeDCF(params: DCFParams): DCFResult {
  const { fcf, growthRate, terminalGrowth, discountRate, years, sharesOutstanding, netDebt } = params
  
  let projectedFCF = fcf
  let pvSum = 0
  
  for (let i = 1; i <= years; i++) {
    projectedFCF *= (1 + growthRate / 100)
    pvSum += projectedFCF / Math.pow(1 + discountRate / 100, i)
  }
  
  // Terminal value (Gordon Growth)
  const terminalFCF  = projectedFCF * (1 + terminalGrowth / 100)
  const terminalValue = terminalFCF / ((discountRate - terminalGrowth) / 100)
  const pvTerminal   = terminalValue / Math.pow(1 + discountRate / 100, years)
  
  const enterpriseValue = pvSum + pvTerminal
  const equityValue     = enterpriseValue - netDebt
  const intrinsicValue  = equityValue / sharesOutstanding
  
  return { intrinsicValue, enterpriseValue, marginOfSafety: (intrinsicValue - currentPrice) / intrinsicValue * 100 }
}
```

#### 7.9.2 WACC Calculator

```
<WACCCalculator>
  <InputPanel>
    <Input label="Risk-Free Rate (%)"      default={computed from 10Y Treasury} />
    <Input label="Equity Risk Premium (%)" default={5.5} />
    <Input label="Beta"                    default={info.beta} />
    <Input label="Cost of Debt (%)"        default={computed: interestExpense/totalDebt} />
    <Input label="Tax Rate (%)"            default={computed: incomeTaxExpense/pretaxIncome} />
    <Input label="Debt Weight (%)"         default={computed: totalDebt/totalCapital} />
  </InputPanel>
  <OutputPanel>
    <MetricCard label="Cost of Equity"  value={ke} />
    <MetricCard label="Cost of Debt"    value={kd} />
    <MetricCard label="WACC"            value={wacc} highlight />
  </OutputPanel>
</WACCCalculator>
```

```typescript
export function computeWACC(p: WACCParams): WACCResult {
  const ke   = p.riskFreeRate + p.beta * p.equityRiskPremium      // CAPM
  const kdAt = p.costOfDebt * (1 - p.taxRate / 100)               // After-tax cost of debt
  const we   = (100 - p.debtWeight) / 100
  const wd   = p.debtWeight / 100
  const wacc = ke * we + kdAt * wd
  return { costOfEquity: ke, afterTaxCostOfDebt: kdAt, wacc }
}
```

---

### 7.10 Insiders Tab

**Route:** `/stock/:ticker/insiders`  
**Data hook:** `useSWR('/api/stock/${ticker}/ownership')`

Five sub-tab pills: **Overview | Top Holders | Insider Trading | Institutional | Congressional**

#### Overview sub-tab

```
<OwnershipOverview>
  <DonutChart
    data={[
      { name: 'Institutional', value: institutionalPct },
      { name: 'Insider',       value: insiderPct },
      { name: 'Retail',        value: retailPct },
    ]}
    colors={['#1A3C5E','#2E7D32','#9E9E9E']}
  />
  <StatRow label="Institutional Investors" value={institutionalPct} subtext="Mutual funds, hedge funds, pension funds" />
  <StatRow label="Insider Investors"        value={insiderPct}       subtext="Company executives, directors, employees" />
  <StatRow label="Shares Outstanding"       value={sharesOutstanding} format="large" />
  <StatRow label="Float Shares"             value={floatShares}       format="large" />
  <StatRow label="Market Cap"               value={marketCap}         format="currency-large" />
  <StatRow label="Total Institutional Holders" value={institutionsCount} />
</OwnershipOverview>
```

#### Python fetcher

```python
def get_ownership(ticker: str) -> dict:
    t    = yf.Ticker(ticker)
    info = t.info
    major = t.major_holders

    def parse_pct(val):
        try: return float(str(val).replace("%","").strip())
        except: return 0.0

    insider_pct = parse_pct(major.iloc[0, 0]) if major is not None and len(major) > 0 else 0
    inst_pct    = parse_pct(major.iloc[1, 0]) if major is not None and len(major) > 1 else 0
    retail_pct  = round(max(0, 100 - insider_pct - inst_pct), 2)

    inst_holders = t.institutional_holders
    holders_list = []
    if inst_holders is not None and not inst_holders.empty:
        for _, row in inst_holders.iterrows():
            holders_list.append({
                "name":       str(row.get("Holder", "")),
                "shares":     int(row.get("Shares", 0)),
                "dateReported": str(row.get("Date Reported", "")),
                "pctHeld":    float(row.get("% Out", 0)),
                "value":      int(row.get("Value", 0)),
            })

    return {
        "institutionalPct":  inst_pct,
        "insiderPct":        insider_pct,
        "retailPct":         retail_pct,
        "sharesOutstanding": info.get("sharesOutstanding"),
        "floatShares":       info.get("floatShares"),
        "marketCap":         info.get("marketCap"),
        "institutionsCount": info.get("institutionsCount") or len(holders_list),
        "topHolders":        holders_list[:15],
    }
```

---

## 8. Global Components

### 8.1 StickyHeader

```tsx
// components/layout/StickyHeader.tsx
// Shows: logo | name | ticker | price | %change | marketCap | Follow btn
// Polls price endpoint every 60s
// On price change: flash green (up) or red (down) for 2s

interface StickyHeaderProps {
  ticker: string
}
```

### 8.2 TabNav

```typescript
const TABS = [
  { label: 'Summary',         slug: 'summary',       icon: 'LayoutGrid' },
  { label: 'Snapshot',        slug: 'snapshot',      icon: 'Camera' },
  { label: 'Social Feed',     slug: 'social',        icon: 'MessageSquare' },
  { label: 'Compare',         slug: 'compare',       icon: 'GitCompare' },
  { label: 'Wall St Estimates',slug:'estimates',     icon: 'TrendingUp' },
  { label: 'Profitability',   slug: 'profitability', icon: 'DollarSign' },
  { label: 'Solvency',        slug: 'solvency',      icon: 'Shield' },
  { label: 'Financials',      slug: 'financials',    icon: 'BarChart2' },
  { label: 'Calculators',     slug: 'calculators',   icon: 'Calculator' },
  { label: 'Insiders',        slug: 'insiders',      icon: 'Users' },
]
// Active tab: underline 3px green + bg-green-50 tint
// Mobile: horizontal scroll with overflow-x-auto
```

### 8.3 MetricCard

```tsx
interface MetricCardProps {
  label: string
  value: number | null
  format?: 'number' | 'pct' | 'currency' | 'large' | 'currency-large'
  trend?: 'up' | 'down' | 'neutral'
  benchmark?: number       // shows vs. industry avg tooltip
  description?: string     // tooltip explaining the metric
  skeleton?: boolean
}
```

### 8.4 Skeleton

```tsx
// Shows during loading state — matches the shape of the content it replaces
// Usage: if (!data) return <Skeleton variant="card" />
// Variants: 'card' | 'table' | 'chart' | 'text'
```

### 8.5 ErrorState

```tsx
// Shows when API returns error
// Props: message, onRetry
// Never show a blank white page
```

---

## 9. State Management

```typescript
// store/stockStore.ts
import { create } from 'zustand'

interface StockStore {
  watchlist:    string[]
  addToWatchlist:    (ticker: string) => void
  removeFromWatchlist: (ticker: string) => void
  
  compareTickers: string[]
  addCompare:    (ticker: string) => void
  removeCompare: (ticker: string) => void
  
  dcfParams:     Record<string, DCFParams>   // keyed by ticker
  setDcfParams:  (ticker: string, params: DCFParams) => void
}

// Persist watchlist + dcfParams to localStorage
```

---

## 10. Caching Strategy

```typescript
// Cache TTLs in Next.js API routes
const TTL = {
  price:       15 * 60,       // 15 minutes
  profile:     24 * 60 * 60,  // 24 hours
  financials:  24 * 60 * 60,  // 24 hours
  ratios:      24 * 60 * 60,  // 24 hours
  scores:      24 * 60 * 60,  // 24 hours
  estimates:    4 * 60 * 60,  //  4 hours
  news:         30 * 60,       // 30 minutes
  ownership:   24 * 60 * 60,  // 24 hours
}

// SWR refresh intervals (client-side)
const REFRESH = {
  price:    60_000,            // 60s
  news:  1_800_000,            // 30 min
  others:        0,            // no auto-refresh (rely on cache)
}
```

---

## 11. UX & Design System

### Color Palette

```typescript
// tailwind.config.ts — extend colors
const colors = {
  brand:   { DEFAULT: '#1A3C5E', light: '#E8F0F9' },
  accent:  { DEFAULT: '#2E7D32', light: '#E8F5E9', mid: '#A5D6A7' },
  warning: { DEFAULT: '#E65100', light: '#FFF3E0' },
  danger:  { DEFAULT: '#B71C1C', light: '#FFEBEE' },
  neutral: { 50:'#FAFAFA', 100:'#F5F5F5', 200:'#E0E0E0', 600:'#757575', 900:'#212121' },
}
```

### Typography

```
Page title:   text-2xl font-bold text-brand
Section head: text-lg font-semibold text-brand
Metric label: text-xs uppercase tracking-wide text-neutral-600
Metric value: text-2xl font-bold text-neutral-900
Body:         text-sm text-neutral-700
```

### Spacing

```
Page padding:  px-4 md:px-8 py-6
Card padding:  p-4
Grid gap:      gap-4
Section gap:   space-y-8
```

### Key UX Rules (implement these)

1. **Never show a blank page during load** — always render skeleton matching content shape
2. **Metric values always include units** — `$140.22B` not `140.22`
3. **Every metric has a tooltip** explaining what it means (Lucide `Info` icon, hover shows description)
4. **Positive values = green, negative = red** — plus `▲` / `▼` arrows (not color alone)
5. **Charts must have hover crosshair + tooltip** showing exact date + value
6. **Mobile nav = horizontal scroll strip** — all 10 tabs accessible, no overflow hidden
7. **Price change flash** — when price updates, flash `bg-green-200` or `bg-red-200` for 1.5s

---

## 12. Computed Metrics

### 12.1 Altman Z-Score

```typescript
// lib/compute.ts
export function computeAltmanZ(bs: BalanceSheet, fi: IncomeStatement, mktCap: number): AltmanResult {
  const ta   = bs.totalAssets
  const cl   = bs.currentLiabilities
  const ca   = bs.currentAssets
  const re   = bs.retainedEarnings
  const ebit = fi.ebit
  const rev  = fi.totalRevenue
  const tl   = bs.totalLiabilities

  const X1 = (ca - cl) / ta
  const X2 = re / ta
  const X3 = ebit / ta
  const X4 = mktCap / tl
  const X5 = rev / ta

  const z = 1.2*X1 + 1.4*X2 + 3.3*X3 + 0.6*X4 + 1.0*X5
  const zone = z > 2.99 ? 'Safe' : z > 1.81 ? 'Grey Zone' : 'Distress'
  return { score: Math.round(z * 100) / 100, zone }
}
```

### 12.2 Piotroski F-Score

```typescript
export function computePiotroski(curr: FinancialYear, prev: FinancialYear): PiotroskiResult {
  const signals: Record<string, boolean> = {
    // Profitability (4 signals)
    roa_positive:     curr.netIncome / curr.totalAssets > 0,
    ocf_positive:     curr.operatingCashFlow > 0,
    roa_increasing:   curr.netIncome / curr.totalAssets > prev.netIncome / prev.totalAssets,
    accruals_low:     curr.operatingCashFlow / curr.totalAssets > curr.netIncome / curr.totalAssets,
    // Leverage & Liquidity (3 signals)
    leverage_down:    curr.longTermDebt / curr.totalAssets < prev.longTermDebt / prev.totalAssets,
    liquidity_up:     curr.currentRatio > prev.currentRatio,
    no_dilution:      curr.sharesOutstanding <= prev.sharesOutstanding,
    // Efficiency (2 signals)
    gross_margin_up:  curr.grossMargin > prev.grossMargin,
    asset_turnover_up:curr.totalRevenue / curr.totalAssets > prev.totalRevenue / prev.totalAssets,
  }
  const score = Object.values(signals).filter(Boolean).length
  return { score, signals, interpretation: score >= 7 ? 'Strong' : score >= 4 ? 'Neutral' : 'Weak' }
}
```

### 12.3 Free Cash Flow

```typescript
export function computeFCF(operatingCashFlow: number, capitalExpenditures: number): number {
  // Note: yfinance returns CapEx as negative number in cashflow statement
  return operatingCashFlow + capitalExpenditures  // adding negative = subtracting
}
```

---

## 13. Acceptance Criteria

### Must pass before shipping

- [ ] Search bar on home page correctly resolves any valid US ticker to the stock page
- [ ] StickyHeader shows correct price with live update (max 60s delay)
- [ ] All 10 tabs render without white screens — skeletons show during load
- [ ] Summary MVP Cards show real data for AAPL (verify: OCF ~$140B, ROE ~146%)
- [ ] Altman Z-Score for AAPL computes to ~12.84
- [ ] Piotroski for AAPL computes to 9/9
- [ ] DCF calculator updates intrinsic value in real-time as sliders move
- [ ] WACC calculator auto-populates from fetched financial data
- [ ] Ownership donut for AAPL shows ~64% institutional
- [ ] Compare tab shows green highlight on best metric value across tickers
- [ ] Mobile (375px) — all tabs accessible, no content overflow clipped
- [ ] Metric tooltips visible on hover for all MetricCard components
- [ ] Price change flashes green/red correctly
- [ ] Charts show crosshair + tooltip on hover

---

## 14. Environment Variables

```bash
# .env.local
FINNHUB_API_KEY=your_key_here         # https://finnhub.io/register
ALPHA_VANTAGE_KEY=your_key_here       # https://www.alphavantage.co/support/#api-key
FMP_API_KEY=your_key_here             # https://financialmodelingprep.com/developer
QUIVER_QUANT_KEY=your_key_here        # https://www.quiverquant.com/signup
PYTHON_API_URL=http://localhost:8000  # URL of FastAPI Python service
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

```python
# python/.env (loaded by python-dotenv)
FINNHUB_API_KEY=your_key_here
FMP_API_KEY=your_key_here
QUIVER_QUANT_KEY=your_key_here
```

---

## How to use this PRD with Claude

Paste this entire document into a Claude conversation, then give one of these prompts:

```
"Using the PRD above, scaffold the full Next.js + TypeScript project structure 
and implement the Python FastAPI service with all fetcher functions."

"Using the PRD above, build the Summary tab React components including the 
MVPCardGrid, CompanyHero, and all data hooks."

"Using the PRD above, implement the lib/compute.ts file with Altman Z-Score, 
Piotroski F-Score, DCF, and WACC calculations — include unit tests."

"Using the PRD above, build the Calculators tab with the DCF slider UI and 
the sensitivity table component."
```

---

*Last updated: June 2026 | Based on StockMVP.com (stock-mvp.com) reverse-engineered from screenshots*
