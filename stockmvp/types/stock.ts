// All shared TypeScript interfaces for stock data shapes.

export interface CompanyProfile {
  ticker: string
  name: string
  logo: string
  exchange: string
  sector: string
  industry: string
  ceo: string
  employees: number | null
  ipoDate: string | number | null
  description: string
  website: string
  currentPrice: number | null
  marketCap: number | null
  trailingPE: number | null
  priceToBook: number | null
  evToEbitda: number | null
  dividendYield: number | null
  payoutRatio: number | null
  debtToEquity: number | null
  returnOnEquity: number | null
  returnOnAssets: number | null
  trailingEps: number | null
  grossMargins: number | null
  operatingMargins: number | null
  profitMargins: number | null
  currentRatio: number | null
  quickRatio: number | null
  beta: number | null
  sharesOutstanding: number | null
  floatShares: number | null
  fiftyTwoWeekHigh: number | null
  fiftyTwoWeekLow: number | null
  revenueYoY: number | null
  epsYoY: number | null
  mock?: boolean
}

export interface PriceQuote {
  ticker: string
  price: number
  change: number
  changePct: number
  marketCap: number | null
  asOf: number // unix seconds
  mock?: boolean
}

export interface MVPCardData {
  cashGeneration: { ocf: number | null; fcf: number | null }
  valuation: { pe: number | null; pb: number | null; evEbitda: number | null }
  growth: { revenueYoY: number | null; epsYoY: number | null }
  dividend: { yield: number | null; payoutRatio: number | null }
  earningsQuality: { eps: number | null; accrualRatio: number | null }
  financialHealth: { debtToEquity: number | null; altmanZ: number | null }
}

export interface RatiosResponse {
  roe: number | null
  roa: number | null
  roic: number | null
  grossMargin: number | null
  operatingMargin: number | null
  netMargin: number | null
  currentRatio: number | null
  quickRatio: number | null
  debtToEquity: number | null
  debtToEbitda: number | null
  interestCoverage: number | null
  ocf: number | null
  fcf: number | null
  accrualRatio: number | null
  netDebt: number | null
  history: TrendHistory
  quarterlyHistory: TrendHistory
  mock?: boolean
}

export interface TrendHistory {
  // Period labels: fiscal years ("2024") or quarters ("Q2 25")
  years: string[]
  revenue: (number | null)[]
  netIncome: (number | null)[]
  grossMarginHistory: (number | null)[]
  operatingMarginHistory: (number | null)[]
  netMarginHistory: (number | null)[]
  debtToEquityHistory: (number | null)[]
}

export interface ScoresResponse {
  altmanZ: { score: number | null; zone: 'Safe' | 'Grey Zone' | 'Distress' | null }
  piotroski: {
    score: number | null
    signals: Record<string, boolean>
    interpretation: 'Strong' | 'Neutral' | 'Weak' | null
  }
  mock?: boolean
}

export interface StatementTable {
  columns: string[]
  rows: { label: string; values: Record<string, number | null> }[]
}

export interface FinancialsResponse {
  annual: {
    incomeStatement: StatementTable
    balanceSheet: StatementTable
    cashFlow: StatementTable
  }
  quarterly: {
    incomeStatement: StatementTable
    balanceSheet: StatementTable
    cashFlow: StatementTable
  }
  mock?: boolean
}

export interface ConsensusCounts {
  strongBuy: number
  buy: number
  hold: number
  sell: number
  strongSell: number
}

export interface EstimateRow {
  period: string
  low: number | null
  mean: number | null
  high: number | null
  actual: number | null
}

export interface EstimatesResponse {
  consensus: ConsensusCounts
  priceTarget: {
    low: number | null
    mean: number | null
    high: number | null
    median: number | null
  }
  epsEstimates: EstimateRow[]
  revenueEstimates: EstimateRow[]
  revisions: { upgrades: number; downgrades: number; period: string }
  mock?: boolean
}

export interface NewsArticle {
  headline: string
  summary: string
  source: string
  url: string
  datetime: number // unix seconds
  sentiment: 'positive' | 'negative' | 'neutral'
  type: 'news' | 'reddit'
}

export interface HolderRow {
  name: string
  shares: number
  dateReported: string
  pctHeld: number
  value: number
}

export interface InsiderTransaction {
  name: string
  title: string
  date: string
  type: 'Buy' | 'Sell'
  shares: number
  value: number
}

export interface CongressionalTrade {
  representative: string
  chamber: 'House' | 'Senate'
  date: string
  type: 'Purchase' | 'Sale'
  amountRange: string
}

export interface OwnershipResponse {
  institutionalPct: number
  insiderPct: number
  retailPct: number
  sharesOutstanding: number | null
  floatShares: number | null
  marketCap: number | null
  institutionsCount: number | null
  topHolders: HolderRow[]
  insiderTransactions: InsiderTransaction[]
  congressionalTrades: CongressionalTrade[]
  mock?: boolean
}

export interface SearchResult {
  ticker: string
  name: string
  exchange: string
}

// ---- Calculators ----

export interface DCFParams {
  fcf: number
  growthRate: number // % for years 1..N
  terminalGrowth: number // %
  discountRate: number // % (WACC)
  years: number
  sharesOutstanding: number
  netDebt: number
  currentPrice: number
}

export interface DCFResult {
  intrinsicValue: number
  enterpriseValue: number
  equityValue: number
  marginOfSafety: number // %
}

export interface WACCParams {
  riskFreeRate: number // %
  equityRiskPremium: number // %
  beta: number
  costOfDebt: number // %
  taxRate: number // %
  debtWeight: number // %
}

export interface WACCResult {
  costOfEquity: number
  afterTaxCostOfDebt: number
  wacc: number
}

export interface BalanceSheetSnapshot {
  totalAssets: number
  currentLiabilities: number
  currentAssets: number
  retainedEarnings: number
  totalLiabilities: number
}

export interface IncomeSnapshot {
  ebit: number
  totalRevenue: number
}

export interface AltmanResult {
  score: number
  zone: 'Safe' | 'Grey Zone' | 'Distress'
}

export interface FinancialYear {
  netIncome: number
  totalAssets: number
  operatingCashFlow: number
  longTermDebt: number
  currentRatio: number
  sharesOutstanding: number
  grossMargin: number
  totalRevenue: number
}

export interface PiotroskiResult {
  score: number
  signals: Record<string, boolean>
  interpretation: 'Strong' | 'Neutral' | 'Weak'
}
