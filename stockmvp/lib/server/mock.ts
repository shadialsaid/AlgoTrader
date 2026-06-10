// Bundled mock data so the app is fully demoable without the Python service
// or external API keys. AAPL values approximate real FY2024 figures (the PRD
// acceptance criteria reference them); other tickers get deterministic
// variations derived from the ticker string.

import type {
  CompanyProfile,
  EstimatesResponse,
  FinancialsResponse,
  NewsArticle,
  OwnershipResponse,
  PriceQuote,
  RatiosResponse,
  ScoresResponse,
  SearchResult,
  StatementTable,
} from '@/types/stock'

function hashSeed(ticker: string): number {
  let h = 0
  for (const c of ticker) h = (h * 31 + c.charCodeAt(0)) % 997
  return h / 997 // 0..1
}

// AAPL ≈ 1.0; other tickers scale 0.05x–1.5x deterministically.
function scaleFor(ticker: string): number {
  if (ticker === 'AAPL') return 1
  return 0.05 + hashSeed(ticker) * 1.45
}

const B = 1e9

export function mockProfile(ticker: string): CompanyProfile {
  const s = scaleFor(ticker)
  const isAapl = ticker === 'AAPL'
  return {
    ticker,
    name: isAapl ? 'Apple Inc.' : `${ticker} Corporation`,
    logo: `https://static.finnhub.io/logo/${ticker.toLowerCase()}.png`,
    exchange: 'NASDAQ',
    sector: 'Technology',
    industry: isAapl ? 'Consumer Electronics' : 'Diversified',
    ceo: isAapl ? 'Timothy D. Cook' : 'Jane Doe',
    employees: Math.round(164_000 * s),
    ipoDate: isAapl ? '1980-12-12' : '2000-01-01',
    description: isAapl
      ? 'Apple Inc. designs, manufactures, and markets smartphones, personal computers, tablets, wearables, and accessories worldwide. The company offers iPhone, Mac, iPad, and wearables, home, and accessories. It also provides AppleCare support and cloud services; and operates platforms including the App Store. In addition, the company offers various services, such as Apple Arcade, Apple Fitness+, Apple Music, Apple News+, Apple TV+, Apple Card, and Apple Pay. Apple Inc. was founded in 1976 and is headquartered in Cupertino, California.'
      : `${ticker} Corporation is a diversified company. (Mock profile — start the Python data service for live data.)`,
    website: isAapl ? 'https://www.apple.com' : `https://example.com/${ticker.toLowerCase()}`,
    currentPrice: round2(232.5 * s),
    marketCap: Math.round(3_550 * s) * B,
    trailingPE: round2(35.2 * (0.6 + s * 0.4)),
    priceToBook: round2(47.3 * (0.3 + s * 0.7)),
    evToEbitda: round2(26.8 * (0.6 + s * 0.4)),
    dividendYield: 0.0044,
    payoutRatio: 0.157,
    debtToEquity: round2(1.87 * (0.4 + s * 0.6)),
    returnOnEquity: 1.4625, // ~146% per acceptance criteria
    returnOnAssets: 0.2146,
    trailingEps: round2(6.6 * s),
    grossMargins: 0.4621,
    operatingMargins: 0.3151,
    profitMargins: 0.2397,
    currentRatio: 0.87,
    quickRatio: 0.83,
    beta: round2(1.24 * (0.7 + s * 0.3)),
    sharesOutstanding: Math.round(15_300 * s) * 1e6,
    floatShares: Math.round(15_270 * s) * 1e6,
    fiftyTwoWeekHigh: round2(260.1 * s),
    fiftyTwoWeekLow: round2(164.08 * s),
    revenueYoY: 0.0202,
    epsYoY: 0.1041,
  }
}

export function mockPrice(ticker: string): PriceQuote {
  const s = scaleFor(ticker)
  const base = 232.5 * s
  // Small deterministic intraday wobble so the price flash is observable.
  const wobble = Math.sin(Date.now() / 60_000) * base * 0.002
  const price = round2(base + wobble)
  const prevClose = round2(base * 0.9942)
  return {
    ticker,
    price,
    change: round2(price - prevClose),
    changePct: round2(((price - prevClose) / prevClose) * 100),
    marketCap: Math.round(3_550 * s) * B,
    asOf: Math.floor(Date.now() / 1000),
  }
}

export function mockRatios(ticker: string): RatiosResponse {
  const s = scaleFor(ticker)
  const years = ['2020', '2021', '2022', '2023', '2024']
  const revenue = [274.5, 365.8, 394.3, 383.3, 391.0].map((v) => Math.round(v * s * B))
  const netIncome = [57.4, 94.7, 99.8, 97.0, 93.7].map((v) => Math.round(v * s * B))
  return {
    roe: 1.4625,
    roa: 0.2146,
    roic: 0.564,
    grossMargin: 0.4621,
    operatingMargin: 0.3151,
    netMargin: 0.2397,
    currentRatio: 0.87,
    quickRatio: 0.83,
    debtToEquity: round2(1.87 * (0.4 + s * 0.6)),
    debtToEbitda: round2(0.79 * (0.5 + s * 0.5)),
    interestCoverage: round2(34.2 * (0.5 + s * 0.5)),
    ocf: Math.round(140.7 * s * B), // ~$140B OCF per acceptance criteria
    fcf: Math.round(108.8 * s * B),
    accrualRatio: -0.129,
    netDebt: Math.round(76.7 * s * B),
    history: {
      years,
      revenue,
      netIncome,
      grossMarginHistory: [0.3823, 0.4178, 0.4331, 0.4413, 0.4621],
      operatingMarginHistory: [0.2415, 0.2978, 0.3029, 0.2982, 0.3151],
      netMarginHistory: [0.2091, 0.2588, 0.2531, 0.2531, 0.2397],
      debtToEquityHistory: [1.69, 1.97, 2.61, 1.99, round2(1.87 * (0.4 + s * 0.6))],
    },
    quarterlyHistory: {
      years: ['Q3 24', 'Q4 24', 'Q1 25', 'Q2 25', 'Q3 25', 'Q4 25', 'Q1 26', 'Q2 26'],
      revenue: [85.8, 94.9, 124.3, 95.4, 94.0, 102.5, 137.0, 99.1].map((v) =>
        Math.round(v * s * B)
      ),
      netIncome: [21.4, 14.7, 36.3, 24.8, 23.4, 27.5, 40.2, 26.0].map((v) =>
        Math.round(v * s * B)
      ),
      grossMarginHistory: [0.4626, 0.4622, 0.4691, 0.4706, 0.4668, 0.4714, 0.4791, 0.4733],
      operatingMarginHistory: [0.2952, 0.3117, 0.3434, 0.3103, 0.2997, 0.3201, 0.3506, 0.3148],
      netMarginHistory: [0.2494, 0.1549, 0.2921, 0.26, 0.2489, 0.2683, 0.2934, 0.2623],
      debtToEquityHistory: [1.94, 1.87, 1.78, 1.82, 1.84, 1.79, 1.7, round2(1.87 * (0.4 + s * 0.6))],
    },
  }
}

export function mockScores(ticker: string): ScoresResponse {
  const isAapl = ticker === 'AAPL'
  const s = scaleFor(ticker)
  return {
    altmanZ: {
      score: isAapl ? 12.84 : round2(1.5 + s * 8),
      zone: isAapl || 1.5 + s * 8 > 2.99 ? 'Safe' : 1.5 + s * 8 > 1.81 ? 'Grey Zone' : 'Distress',
    },
    piotroski: {
      score: isAapl ? 9 : Math.max(2, Math.round(s * 9)),
      signals: {
        roa_positive: true,
        ocf_positive: true,
        roa_increasing: isAapl || s > 0.4,
        accruals_low: true,
        leverage_down: isAapl || s > 0.3,
        liquidity_up: isAapl || s > 0.5,
        no_dilution: true,
        gross_margin_up: isAapl || s > 0.6,
        asset_turnover_up: isAapl || s > 0.45,
      },
      interpretation: isAapl ? 'Strong' : s * 9 >= 7 ? 'Strong' : s * 9 >= 4 ? 'Neutral' : 'Weak',
    },
  }
}

function statement(
  labels: string[],
  cols: string[],
  base: number[],
  growth: number
): StatementTable {
  const rows = labels.map((label, i) => {
    const values: Record<string, number | null> = {}
    cols.forEach((col, j) => {
      const drift = Math.pow(1 + growth, cols.length - 1 - j)
      values[col] = Math.round(base[i] * drift)
    })
    return { label, values }
  })
  return { columns: cols, rows }
}

export function mockFinancials(ticker: string): FinancialsResponse {
  const s = scaleFor(ticker)
  const annualCols = ['2024-09-28', '2023-09-30', '2022-09-24', '2021-09-25']
  const quarterCols = ['2025-03-29', '2024-12-28', '2024-09-28', '2024-06-29']

  const isLabels = [
    'Total Revenue',
    'Cost Of Revenue',
    'Gross Profit',
    'Operating Expense',
    'Operating Income',
    'Pretax Income',
    'Tax Provision',
    'Net Income',
    'Basic EPS',
    'EBIT',
    'EBITDA',
  ]
  const isBase = [391.0, 210.4, 180.7, 57.5, 123.2, 123.5, 29.7, 93.7, 0.0000000066, 123.5, 134.7].map(
    (v) => v * s * B
  )

  const bsLabels = [
    'Total Assets',
    'Current Assets',
    'Cash And Cash Equivalents',
    'Total Liabilities Net Minority Interest',
    'Current Liabilities',
    'Long Term Debt',
    'Total Debt',
    'Retained Earnings',
    'Stockholders Equity',
    'Working Capital',
  ]
  const bsBase = [365.0, 152.99, 29.94, 308.0, 176.4, 85.75, 106.6, -19.15, 56.95, -23.4].map(
    (v) => v * s * B
  )

  const cfLabels = [
    'Operating Cash Flow',
    'Investing Cash Flow',
    'Financing Cash Flow',
    'Capital Expenditure',
    'Free Cash Flow',
    'Repurchase Of Capital Stock',
    'Cash Dividends Paid',
    'End Cash Position',
  ]
  const cfBase = [140.7, 4.5, -121.98, -31.9, 108.8, -94.9, -15.2, 29.94].map((v) => v * s * B)

  const annual = {
    incomeStatement: statement(isLabels, annualCols, isBase, 0.04),
    balanceSheet: statement(bsLabels, annualCols, bsBase, 0.02),
    cashFlow: statement(cfLabels, annualCols, cfBase, 0.05),
  }
  const quarterly = {
    incomeStatement: statement(isLabels, quarterCols, isBase.map((v) => v / 4), 0.02),
    balanceSheet: statement(bsLabels, quarterCols, bsBase, 0.005),
    cashFlow: statement(cfLabels, quarterCols, cfBase.map((v) => v / 4), 0.03),
  }
  return { annual, quarterly }
}

export function mockEstimates(ticker: string): EstimatesResponse {
  const s = scaleFor(ticker)
  const price = 232.5 * s
  return {
    consensus: { strongBuy: 12, buy: 21, hold: 14, sell: 2, strongSell: 1 },
    priceTarget: {
      low: round2(price * 0.73),
      mean: round2(price * 1.08),
      high: round2(price * 1.29),
      median: round2(price * 1.075),
    },
    epsEstimates: [
      { period: 'FY2025', low: round2(7.05 * s), mean: round2(7.35 * s), high: round2(7.68 * s), actual: null },
      { period: 'FY2026', low: round2(7.6 * s), mean: round2(8.21 * s), high: round2(8.9 * s), actual: null },
      { period: 'FY2024', low: round2(6.55 * s), mean: round2(6.7 * s), high: round2(6.84 * s), actual: round2(6.75 * s) },
      { period: 'FY2023', low: round2(5.96 * s), mean: round2(6.08 * s), high: round2(6.2 * s), actual: round2(6.13 * s) },
    ],
    revenueEstimates: [
      { period: 'FY2025', low: 400.1 * s * B, mean: 408.6 * s * B, high: 419.2 * s * B, actual: null },
      { period: 'FY2026', low: 420.5 * s * B, mean: 435.3 * s * B, high: 452.0 * s * B, actual: null },
      { period: 'FY2024', low: 384.0 * s * B, mean: 389.8 * s * B, high: 394.9 * s * B, actual: 391.0 * s * B },
      { period: 'FY2023', low: 379.1 * s * B, mean: 383.5 * s * B, high: 387.8 * s * B, actual: 383.3 * s * B },
    ],
    revisions: { upgrades: 6, downgrades: 2, period: 'Last 30 days' },
  }
}

export function mockNews(ticker: string): NewsArticle[] {
  const now = Math.floor(Date.now() / 1000)
  const items: [string, string, string, number, NewsArticle['sentiment'], NewsArticle['type']][] = [
    [
      `${ticker} beats quarterly revenue estimates on strong services growth`,
      'Services segment revenue grew double digits year over year, offsetting softer hardware demand.',
      'Reuters', now - 2 * 3600, 'positive', 'news',
    ],
    [
      `Analysts raise ${ticker} price targets ahead of product event`,
      'Several Wall Street firms lifted targets citing a resilient upgrade cycle.',
      'Bloomberg', now - 5 * 3600, 'positive', 'news',
    ],
    [
      `${ticker} faces regulatory scrutiny in the EU over app store rules`,
      'The probe focuses on compliance with the Digital Markets Act.',
      'Financial Times', now - 9 * 3600, 'negative', 'news',
    ],
    [
      `What $${ticker}'s buyback program means for shareholders`,
      'The board authorized an expanded share repurchase program.',
      'MarketWatch', now - 26 * 3600, 'neutral', 'news',
    ],
    [
      `DD: Why I think ${ticker} is still undervalued at current levels`,
      'Long thesis based on free cash flow yield and services margin expansion.',
      'r/stocks', now - 12 * 3600, 'positive', 'reddit',
    ],
    [
      `${ticker} supply chain checks point to stable demand — discussion`,
      'Channel checks from Asia suggest order cuts have stabilized.',
      'r/investing', now - 30 * 3600, 'neutral', 'reddit',
    ],
    [
      `${ticker} announces new AI features across its device lineup`,
      'On-device models headline the next OS release.',
      'The Verge', now - 50 * 3600, 'positive', 'news',
    ],
    [
      `Concerns grow over ${ticker} exposure to China demand`,
      'Competitive pressure in the region weighs on shipment forecasts.',
      'WSJ', now - 70 * 3600, 'negative', 'news',
    ],
  ]
  return items.map(([headline, summary, source, datetime, sentiment, type]) => ({
    headline,
    summary,
    source,
    url: 'https://example.com/article',
    datetime,
    sentiment,
    type,
  }))
}

export function mockOwnership(ticker: string): OwnershipResponse {
  const s = scaleFor(ticker)
  const shares = Math.round(15_300 * s) * 1e6
  const price = 232.5 * s
  const holders = [
    ['Vanguard Group Inc', 0.0931],
    ['BlackRock Inc.', 0.0744],
    ['Berkshire Hathaway, Inc', 0.0196],
    ['State Street Corporation', 0.0394],
    ['FMR, LLC', 0.0223],
    ['Geode Capital Management, LLC', 0.0231],
    ['Morgan Stanley', 0.0151],
    ['JP Morgan Chase & Company', 0.0142],
    ['Norges Bank Investment Management', 0.0119],
    ['Northern Trust Corporation', 0.0103],
  ] as const
  return {
    institutionalPct: 64.18, // ~64% institutional per acceptance criteria
    insiderPct: 2.06,
    retailPct: 33.76,
    sharesOutstanding: shares,
    floatShares: Math.round(shares * 0.998),
    marketCap: Math.round(3_550 * s) * B,
    institutionsCount: 6843,
    topHolders: holders.map(([name, pct]) => ({
      name,
      shares: Math.round(shares * pct),
      dateReported: '2026-03-31',
      pctHeld: round2(pct * 100),
      value: Math.round(shares * pct * price),
    })),
    insiderTransactions: [
      { name: 'COOK TIMOTHY D', title: 'CEO', date: '2026-04-02', type: 'Sell', shares: 223_986, value: 51_900_000 },
      { name: 'MAESTRI LUCA', title: 'Former CFO', date: '2026-02-10', type: 'Sell', shares: 110_000, value: 24_700_000 },
      { name: 'ADAMS KATHERINE L', title: 'General Counsel', date: '2026-01-21', type: 'Sell', shares: 88_900, value: 19_300_000 },
      { name: "O'BRIEN DEIRDRE", title: 'SVP People & Retail', date: '2025-11-15', type: 'Sell', shares: 60_500, value: 13_900_000 },
      { name: 'LEVINSON ARTHUR D', title: 'Director', date: '2025-10-03', type: 'Buy', shares: 10_000, value: 2_280_000 },
    ],
    congressionalTrades: [
      { representative: 'Nancy Pelosi', chamber: 'House', date: '2026-03-12', type: 'Purchase', amountRange: '$250,001 – $500,000' },
      { representative: 'Tommy Tuberville', chamber: 'Senate', date: '2026-02-27', type: 'Sale', amountRange: '$15,001 – $50,000' },
      { representative: 'Josh Gottheimer', chamber: 'House', date: '2026-01-30', type: 'Purchase', amountRange: '$1,001 – $15,000' },
      { representative: 'Dan Crenshaw', chamber: 'House', date: '2025-12-18', type: 'Purchase', amountRange: '$1,001 – $15,000' },
    ],
  }
}

const SEARCH_UNIVERSE: SearchResult[] = [
  { ticker: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ' },
  { ticker: 'MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ' },
  { ticker: 'GOOGL', name: 'Alphabet Inc.', exchange: 'NASDAQ' },
  { ticker: 'AMZN', name: 'Amazon.com, Inc.', exchange: 'NASDAQ' },
  { ticker: 'NVDA', name: 'NVIDIA Corporation', exchange: 'NASDAQ' },
  { ticker: 'META', name: 'Meta Platforms, Inc.', exchange: 'NASDAQ' },
  { ticker: 'TSLA', name: 'Tesla, Inc.', exchange: 'NASDAQ' },
  { ticker: 'BRK-B', name: 'Berkshire Hathaway Inc.', exchange: 'NYSE' },
  { ticker: 'JPM', name: 'JPMorgan Chase & Co.', exchange: 'NYSE' },
  { ticker: 'V', name: 'Visa Inc.', exchange: 'NYSE' },
  { ticker: 'JNJ', name: 'Johnson & Johnson', exchange: 'NYSE' },
  { ticker: 'WMT', name: 'Walmart Inc.', exchange: 'NYSE' },
  { ticker: 'XOM', name: 'Exxon Mobil Corporation', exchange: 'NYSE' },
  { ticker: 'KO', name: 'The Coca-Cola Company', exchange: 'NYSE' },
  { ticker: 'DIS', name: 'The Walt Disney Company', exchange: 'NYSE' },
]

export function mockSearch(query: string): SearchResult[] {
  const q = query.trim().toUpperCase()
  if (!q) return []
  const matches = SEARCH_UNIVERSE.filter(
    (r) => r.ticker.startsWith(q) || r.name.toUpperCase().includes(q)
  )
  // Any plausible ticker is navigable in mock mode.
  if (matches.length === 0 && /^[A-Z.\-]{1,6}$/.test(q)) {
    return [{ ticker: q, name: `${q} Corporation`, exchange: 'NASDAQ' }]
  }
  return matches.slice(0, 8)
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
