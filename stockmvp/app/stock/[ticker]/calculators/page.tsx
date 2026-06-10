'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { fetcher, stockApi } from '@/lib/api'
import { computeDCF, computeWACC } from '@/lib/compute'
import { formatCurrency, formatLarge } from '@/lib/formatters'
import MetricCard from '@/components/cards/MetricCard'
import Skeleton from '@/components/ui/Skeleton'
import ErrorState from '@/components/ui/ErrorState'
import type { CompanyProfile, RatiosResponse } from '@/types/stock'

const SUB_TABS = ['DCF Model', 'WACC Calculator', 'SEF'] as const
type SubTab = (typeof SUB_TABS)[number]

function Slider({
  label,
  min,
  max,
  step,
  value,
  onChange,
  suffix = '%',
}: {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (v: number) => void
  suffix?: string
}) {
  return (
    <label className="block">
      <div className="flex items-center justify-between text-sm">
        <span className="text-neutral-700">{label}</span>
        <span className="font-bold text-brand">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-brand"
      />
    </label>
  )
}

function NumberInput({
  label,
  value,
  onChange,
  step = 0.1,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
}) {
  return (
    <label className="block">
      <span className="text-sm text-neutral-700">{label}</span>
      <input
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full rounded-lg border border-neutral-200 bg-surface px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-light"
      />
    </label>
  )
}

function DCFTab({ profile, ratios }: { profile: CompanyProfile; ratios: RatiosResponse }) {
  const price = profile.currentPrice ?? 0
  const baseFcf = ratios.fcf ?? 0
  const shares = profile.sharesOutstanding ?? 1
  const netDebt = ratios.netDebt ?? 0

  const [growthRate, setGrowthRate] = useState(8)
  const [terminalGrowth, setTerminalGrowth] = useState(2.5)
  const [discountRate, setDiscountRate] = useState(9)
  const [years, setYears] = useState(5)

  const result = useMemo(
    () =>
      computeDCF({
        fcf: baseFcf,
        growthRate,
        terminalGrowth,
        discountRate,
        years,
        sharesOutstanding: shares,
        netDebt,
        currentPrice: price,
      }),
    [baseFcf, growthRate, terminalGrowth, discountRate, years, shares, netDebt, price]
  )

  const undervalued = result.intrinsicValue > price
  const growthRates = [growthRate - 4, growthRate - 2, growthRate, growthRate + 2, growthRate + 4]
  const discountRates = [
    discountRate - 2,
    discountRate - 1,
    discountRate,
    discountRate + 1,
    discountRate + 2,
  ]

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5 rounded-lg border border-neutral-200 bg-surface p-5 shadow-sm">
        <h3 className="text-lg font-semibold text-brand">Assumptions</h3>
        <Slider label="Revenue Growth Rate (Y1–5)" min={-20} max={50} step={1} value={growthRate} onChange={setGrowthRate} />
        <Slider label="Terminal Growth Rate" min={0} max={5} step={0.1} value={terminalGrowth} onChange={setTerminalGrowth} />
        <Slider label="Discount Rate (WACC)" min={5} max={20} step={0.5} value={discountRate} onChange={setDiscountRate} />
        <Slider label="Projection Years" min={5} max={10} step={1} value={years} onChange={setYears} suffix=" yrs" />
        <p className="text-xs text-neutral-600">
          Base FCF {formatLarge(baseFcf, '$')} · Net debt {formatLarge(netDebt, '$')} · Shares{' '}
          {formatLarge(shares)}
        </p>
      </div>

      <div className="space-y-4">
        <div
          className={`rounded-lg border p-5 shadow-sm ${
            undervalued ? 'border-accent bg-accent-light' : 'border-danger bg-danger-light'
          }`}
        >
          <div className="text-xs uppercase tracking-wide text-neutral-600">Intrinsic Value / Share</div>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-bold text-neutral-900">
              {formatCurrency(result.intrinsicValue)}
            </span>
            <span className="text-sm text-neutral-600">vs current {formatCurrency(price)}</span>
            <span className={`text-sm font-bold ${undervalued ? 'text-accent' : 'text-danger'}`}>
              {undervalued ? '▲ Undervalued' : '▼ Overvalued'}
            </span>
          </div>
          <div className="mt-2 text-sm text-neutral-700">
            Margin of safety:{' '}
            <strong className={result.marginOfSafety >= 0 ? 'text-accent' : 'text-danger'}>
              {result.marginOfSafety.toFixed(1)}%
            </strong>{' '}
            · Enterprise value {formatLarge(result.enterpriseValue, '$')}
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
          <h4 className="mb-2 text-sm font-semibold text-brand">
            Sensitivity — Intrinsic Value (growth ↓ × discount →)
          </h4>
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="px-2 py-1.5 text-left text-neutral-600">g \ r</th>
                {discountRates.map((r) => (
                  <th key={r} className="px-2 py-1.5 text-right text-neutral-600">
                    {r.toFixed(1)}%
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {growthRates.map((g) => (
                <tr key={g} className="border-t border-neutral-100">
                  <td className="px-2 py-1.5 font-medium text-neutral-600">{g.toFixed(0)}%</td>
                  {discountRates.map((r) => {
                    const v = computeDCF({
                      fcf: baseFcf,
                      growthRate: g,
                      terminalGrowth,
                      discountRate: r,
                      years,
                      sharesOutstanding: shares,
                      netDebt,
                      currentPrice: price,
                    }).intrinsicValue
                    const isCenter = g === growthRate && r === discountRate
                    return (
                      <td
                        key={r}
                        className={`px-2 py-1.5 text-right tabular-nums ${
                          isCenter
                            ? 'bg-brand-light font-bold text-brand'
                            : v > price
                              ? 'text-accent'
                              : 'text-danger'
                        }`}
                      >
                        {r <= terminalGrowth ? '—' : formatCurrency(v)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function WACCTab({ profile, ratios }: { profile: CompanyProfile; ratios: RatiosResponse }) {
  // Auto-populate defaults from fetched data where possible.
  const de = ratios.debtToEquity ?? 1
  const defaultDebtWeight = Math.round((de / (1 + de)) * 100)

  const [riskFreeRate, setRiskFreeRate] = useState(4.3)
  const [erp, setErp] = useState(5.5)
  const [beta, setBeta] = useState(profile.beta ?? 1)
  const [costOfDebt, setCostOfDebt] = useState(4.0)
  const [taxRate, setTaxRate] = useState(21)
  const [debtWeight, setDebtWeight] = useState(Math.min(95, Math.max(0, defaultDebtWeight)))

  const result = useMemo(
    () =>
      computeWACC({
        riskFreeRate,
        equityRiskPremium: erp,
        beta,
        costOfDebt,
        taxRate,
        debtWeight,
      }),
    [riskFreeRate, erp, beta, costOfDebt, taxRate, debtWeight]
  )

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="grid grid-cols-2 gap-4 rounded-lg border border-neutral-200 bg-surface p-5 shadow-sm">
        <NumberInput label="Risk-Free Rate (%)" value={riskFreeRate} onChange={setRiskFreeRate} />
        <NumberInput label="Equity Risk Premium (%)" value={erp} onChange={setErp} />
        <NumberInput label="Beta" value={beta} onChange={setBeta} step={0.05} />
        <NumberInput label="Cost of Debt (%)" value={costOfDebt} onChange={setCostOfDebt} />
        <NumberInput label="Tax Rate (%)" value={taxRate} onChange={setTaxRate} step={1} />
        <NumberInput label="Debt Weight (%)" value={debtWeight} onChange={setDebtWeight} step={1} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1">
        <MetricCard
          label="Cost of Equity"
          value={result.costOfEquity / 100}
          format="pct"
          trend="neutral"
          description="CAPM: risk-free rate + beta × equity risk premium."
        />
        <MetricCard
          label="Cost of Debt (after tax)"
          value={result.afterTaxCostOfDebt / 100}
          format="pct"
          trend="neutral"
          description="Pre-tax cost of debt × (1 − tax rate)."
        />
        <div className="rounded-lg border-2 border-brand bg-brand-light p-4">
          <div className="text-xs uppercase tracking-wide text-neutral-600">WACC</div>
          <div className="mt-1 text-3xl font-bold text-brand">{result.wacc.toFixed(2)}%</div>
          <div className="mt-1 text-xs text-neutral-600">
            Use as the discount rate in the DCF model.
          </div>
        </div>
      </div>
    </div>
  )
}

function SEFTab({ profile }: { profile: CompanyProfile }) {
  // Simple Earnings Forecast: project EPS growth, apply an exit P/E,
  // discount back for an implied return.
  const price = profile.currentPrice ?? 0
  const [eps, setEps] = useState(profile.trailingEps ?? 1)
  const [epsGrowth, setEpsGrowth] = useState(10)
  const [exitPE, setExitPE] = useState(Math.round(profile.trailingPE ?? 20))
  const [years, setYears] = useState(5)

  const futureEps = eps * Math.pow(1 + epsGrowth / 100, years)
  const futurePrice = futureEps * exitPE
  const cagr = price > 0 ? (Math.pow(futurePrice / price, 1 / years) - 1) * 100 : 0

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5 rounded-lg border border-neutral-200 bg-surface p-5 shadow-sm">
        <h3 className="text-lg font-semibold text-brand">Simple Earnings Forecast</h3>
        <NumberInput label="Current EPS ($)" value={eps} onChange={setEps} step={0.05} />
        <Slider label="EPS Growth Rate" min={-10} max={40} step={1} value={epsGrowth} onChange={setEpsGrowth} />
        <Slider label="Exit P/E Multiple" min={5} max={50} step={1} value={exitPE} onChange={setExitPE} suffix="×" />
        <Slider label="Holding Period" min={1} max={10} step={1} value={years} onChange={setYears} suffix=" yrs" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1">
        <MetricCard
          label={`EPS in ${years}Y`}
          value={futureEps}
          format="currency"
          trend="neutral"
          description="Current EPS compounded at the assumed growth rate."
        />
        <MetricCard
          label="Implied Price"
          value={futurePrice}
          format="currency"
          trend="neutral"
          description="Projected EPS × exit P/E multiple."
        />
        <div
          className={`rounded-lg border-2 p-4 ${
            cagr >= 10 ? 'border-accent bg-accent-light' : cagr >= 0 ? 'border-warning bg-warning-light' : 'border-danger bg-danger-light'
          }`}
        >
          <div className="text-xs uppercase tracking-wide text-neutral-600">Implied Annual Return</div>
          <div className="mt-1 text-3xl font-bold text-neutral-900">{cagr.toFixed(1)}%</div>
          <div className="mt-1 text-xs text-neutral-600">
            From {formatCurrency(price)} today to {formatCurrency(futurePrice)} in {years} years.
          </div>
        </div>
      </div>
    </div>
  )
}

export default function CalculatorsPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const {
    data: profile,
    error,
    mutate,
  } = useSWR<CompanyProfile>(stockApi(ticker, 'profile'), fetcher)
  const { data: ratios } = useSWR<RatiosResponse>(stockApi(ticker, 'ratios'), fetcher)
  const [tab, setTab] = useState<SubTab>('DCF Model')

  if (error) {
    return <ErrorState message={`Could not load ${ticker} data.`} onRetry={() => mutate()} />
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-brand">Calculators</h2>
      <div className="flex flex-wrap gap-2">
        {SUB_TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              tab === t
                ? 'bg-brand text-white'
                : 'border border-neutral-200 bg-surface text-neutral-600 hover:text-brand'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {!profile || !ratios ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton variant="chart" />
          <Skeleton variant="chart" />
        </div>
      ) : tab === 'DCF Model' ? (
        <DCFTab profile={profile} ratios={ratios} />
      ) : tab === 'WACC Calculator' ? (
        <WACCTab profile={profile} ratios={ratios} />
      ) : (
        <SEFTab profile={profile} />
      )}
    </div>
  )
}
