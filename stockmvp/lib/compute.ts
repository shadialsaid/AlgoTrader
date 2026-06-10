import type {
  AltmanResult,
  BalanceSheetSnapshot,
  DCFParams,
  DCFResult,
  FinancialYear,
  IncomeSnapshot,
  PiotroskiResult,
  WACCParams,
  WACCResult,
} from '@/types/stock'

export function computeAltmanZ(
  bs: BalanceSheetSnapshot,
  fi: IncomeSnapshot,
  mktCap: number
): AltmanResult {
  const ta = bs.totalAssets
  const X1 = (bs.currentAssets - bs.currentLiabilities) / ta
  const X2 = bs.retainedEarnings / ta
  const X3 = fi.ebit / ta
  const X4 = mktCap / bs.totalLiabilities
  const X5 = fi.totalRevenue / ta

  const z = 1.2 * X1 + 1.4 * X2 + 3.3 * X3 + 0.6 * X4 + 1.0 * X5
  const zone = z > 2.99 ? 'Safe' : z > 1.81 ? 'Grey Zone' : 'Distress'
  return { score: Math.round(z * 100) / 100, zone }
}

export function computePiotroski(curr: FinancialYear, prev: FinancialYear): PiotroskiResult {
  const signals: Record<string, boolean> = {
    // Profitability (4 signals)
    roa_positive: curr.netIncome / curr.totalAssets > 0,
    ocf_positive: curr.operatingCashFlow > 0,
    roa_increasing: curr.netIncome / curr.totalAssets > prev.netIncome / prev.totalAssets,
    accruals_low: curr.operatingCashFlow / curr.totalAssets > curr.netIncome / curr.totalAssets,
    // Leverage & Liquidity (3 signals)
    leverage_down: curr.longTermDebt / curr.totalAssets < prev.longTermDebt / prev.totalAssets,
    liquidity_up: curr.currentRatio > prev.currentRatio,
    no_dilution: curr.sharesOutstanding <= prev.sharesOutstanding,
    // Efficiency (2 signals)
    gross_margin_up: curr.grossMargin > prev.grossMargin,
    asset_turnover_up:
      curr.totalRevenue / curr.totalAssets > prev.totalRevenue / prev.totalAssets,
  }
  const score = Object.values(signals).filter(Boolean).length
  return {
    score,
    signals,
    interpretation: score >= 7 ? 'Strong' : score >= 4 ? 'Neutral' : 'Weak',
  }
}

export function computeFCF(operatingCashFlow: number, capitalExpenditures: number): number {
  // yfinance reports CapEx as a negative number, so adding subtracts it.
  return operatingCashFlow + capitalExpenditures
}

export function computeDCF(params: DCFParams): DCFResult {
  const {
    fcf,
    growthRate,
    terminalGrowth,
    discountRate,
    years,
    sharesOutstanding,
    netDebt,
    currentPrice,
  } = params

  let projectedFCF = fcf
  let pvSum = 0

  for (let i = 1; i <= years; i++) {
    projectedFCF *= 1 + growthRate / 100
    pvSum += projectedFCF / Math.pow(1 + discountRate / 100, i)
  }

  // Terminal value (Gordon Growth) — guard against discount <= terminal growth
  const spread = (discountRate - terminalGrowth) / 100
  const terminalFCF = projectedFCF * (1 + terminalGrowth / 100)
  const terminalValue = spread > 0 ? terminalFCF / spread : 0
  const pvTerminal = terminalValue / Math.pow(1 + discountRate / 100, years)

  const enterpriseValue = pvSum + pvTerminal
  const equityValue = enterpriseValue - netDebt
  const intrinsicValue = sharesOutstanding > 0 ? equityValue / sharesOutstanding : 0
  const marginOfSafety =
    intrinsicValue !== 0 ? ((intrinsicValue - currentPrice) / intrinsicValue) * 100 : 0

  return { intrinsicValue, enterpriseValue, equityValue, marginOfSafety }
}

export function computeWACC(p: WACCParams): WACCResult {
  const ke = p.riskFreeRate + p.beta * p.equityRiskPremium // CAPM
  const kdAt = p.costOfDebt * (1 - p.taxRate / 100) // after-tax cost of debt
  const we = (100 - p.debtWeight) / 100
  const wd = p.debtWeight / 100
  const wacc = ke * we + kdAt * wd
  return { costOfEquity: ke, afterTaxCostOfDebt: kdAt, wacc }
}
