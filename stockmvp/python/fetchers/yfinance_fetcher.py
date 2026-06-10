"""yfinance-backed fetchers: profile, price, financial statements, ratios,
scores (Altman Z / Piotroski) and ownership."""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any

import pandas as pd
import yfinance as yf


def _clean(value: Any) -> Any:
    """Make numpy/NaN values JSON-safe."""
    if value is None:
        return None
    if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
        return None
    if hasattr(value, "item"):  # numpy scalar
        return _clean(value.item())
    return value


def _safe_div(a, b):
    try:
        if a is None or b is None or b == 0:
            return None
        return round(a / b, 4)
    except Exception:
        return None


def _row(df: pd.DataFrame, label: str) -> list:
    if df is None or df.empty or label not in df.index:
        return []
    return [_clean(v) for v in df.loc[label].tolist()]


def _first(df: pd.DataFrame, labels: list[str], col: int = 0):
    """First non-null value among candidate row labels at column `col`."""
    if df is None or df.empty:
        return None
    for label in labels:
        if label in df.index:
            try:
                v = _clean(df.loc[label].iloc[col])
                if v is not None:
                    return v
            except IndexError:
                continue
    return None


def get_profile(ticker: str) -> dict:
    t = yf.Ticker(ticker)
    info = t.info
    officers = info.get("companyOfficers") or [{}]

    # Year-over-year growth from the annual income statement
    fi = t.financials
    revs = _row(fi, "Total Revenue")
    eps_rows = _row(fi, "Basic EPS")
    revenue_yoy = _safe_div((revs[0] - revs[1]) if len(revs) > 1 else None, revs[1] if len(revs) > 1 else None)
    eps_yoy = _safe_div(
        (eps_rows[0] - eps_rows[1]) if len(eps_rows) > 1 and None not in eps_rows[:2] else None,
        abs(eps_rows[1]) if len(eps_rows) > 1 and eps_rows[1] else None,
    )

    ipo_epoch = info.get("firstTradeDateEpochUtc")
    ipo_date = (
        datetime.fromtimestamp(ipo_epoch, tz=timezone.utc).date().isoformat()
        if ipo_epoch
        else None
    )

    return {
        "ticker": ticker,
        "name": info.get("longName", ""),
        "logo": f"https://static.finnhub.io/logo/{ticker.lower()}.png",
        "exchange": info.get("exchange", ""),
        "sector": info.get("sector", ""),
        "industry": info.get("industry", ""),
        "ceo": next(
            (o.get("name", "") for o in officers if "CEO" in (o.get("title") or "")),
            officers[0].get("name", "") if officers else "",
        ),
        "employees": info.get("fullTimeEmployees"),
        "ipoDate": ipo_date,
        "description": info.get("longBusinessSummary", ""),
        "website": info.get("website", ""),
        "currentPrice": info.get("currentPrice") or info.get("regularMarketPrice"),
        "marketCap": info.get("marketCap"),
        "trailingPE": _clean(info.get("trailingPE")),
        "priceToBook": _clean(info.get("priceToBook")),
        "evToEbitda": _clean(info.get("enterpriseToEbitda")),
        "dividendYield": _clean(info.get("dividendYield")),
        "payoutRatio": _clean(info.get("payoutRatio")),
        "debtToEquity": (_clean(info.get("debtToEquity")) or 0) / 100 or None,
        "returnOnEquity": _clean(info.get("returnOnEquity")),
        "returnOnAssets": _clean(info.get("returnOnAssets")),
        "trailingEps": _clean(info.get("trailingEps")),
        "grossMargins": _clean(info.get("grossMargins")),
        "operatingMargins": _clean(info.get("operatingMargins")),
        "profitMargins": _clean(info.get("profitMargins")),
        "currentRatio": _clean(info.get("currentRatio")),
        "quickRatio": _clean(info.get("quickRatio")),
        "beta": _clean(info.get("beta")),
        "sharesOutstanding": info.get("sharesOutstanding"),
        "floatShares": info.get("floatShares"),
        "fiftyTwoWeekHigh": _clean(info.get("fiftyTwoWeekHigh")),
        "fiftyTwoWeekLow": _clean(info.get("fiftyTwoWeekLow")),
        "revenueYoY": revenue_yoy,
        "epsYoY": eps_yoy,
    }


def get_price(ticker: str) -> dict:
    t = yf.Ticker(ticker)
    info = t.fast_info
    price = _clean(info.last_price)
    prev = _clean(info.previous_close) or price
    change = round(price - prev, 4) if price is not None and prev is not None else None
    return {
        "ticker": ticker,
        "price": price,
        "change": change,
        "changePct": _safe_div(change, prev) and round(change / prev * 100, 4),
        "marketCap": _clean(info.market_cap),
        "asOf": int(datetime.now(tz=timezone.utc).timestamp()),
    }


def _df_to_rows(df: pd.DataFrame) -> dict:
    if df is None or df.empty:
        return {"columns": [], "rows": []}
    cols = [str(c.date()) if hasattr(c, "date") else str(c) for c in df.columns]
    rows = []
    for idx in df.index:
        values = {}
        for col, v in zip(cols, df.loc[idx].tolist()):
            v = _clean(v)
            values[col] = None if v is None else (round(v, 4) if abs(v) < 1000 else int(v))
        rows.append({"label": str(idx), "values": values})
    return {"columns": cols, "rows": rows}


def get_financials(ticker: str) -> dict:
    t = yf.Ticker(ticker)
    return {
        "annual": {
            "incomeStatement": _df_to_rows(t.financials),
            "balanceSheet": _df_to_rows(t.balance_sheet),
            "cashFlow": _df_to_rows(t.cashflow),
        },
        "quarterly": {
            "incomeStatement": _df_to_rows(t.quarterly_financials),
            "balanceSheet": _df_to_rows(t.quarterly_balance_sheet),
            "cashFlow": _df_to_rows(t.quarterly_cashflow),
        },
    }


def _trend_history(fi: pd.DataFrame, bs: pd.DataFrame, quarterly: bool = False) -> dict:
    """Build the oldest→newest trend series used by the bar charts."""
    if fi is None or fi.empty:
        labels = []
    elif quarterly:
        labels = [f"Q{c.quarter} {str(c.year)[2:]}" for c in fi.columns]
    else:
        labels = [str(c.year) for c in fi.columns]

    revenue = _row(fi, "Total Revenue")
    net_income = _row(fi, "Net Income")
    gross_profit = _row(fi, "Gross Profit")
    op_income = _row(fi, "Operating Income")

    gross_hist = [_safe_div(g, r) for g, r in zip(gross_profit, revenue)]
    op_hist = [_safe_div(o, r) for o, r in zip(op_income, revenue)]
    net_hist = [_safe_div(n, r) for n, r in zip(net_income, revenue)]

    total_debt_hist = _row(bs, "Total Debt")
    equity_hist = _row(bs, "Stockholders Equity")
    de_hist = [_safe_div(d, e) for d, e in zip(total_debt_hist, equity_hist)]

    history = {
        "years": labels,
        "revenue": revenue,
        "netIncome": net_income,
        "grossMarginHistory": gross_hist,
        "operatingMarginHistory": op_hist,
        "netMarginHistory": net_hist,
        "debtToEquityHistory": de_hist,
    }
    for series in history.values():
        series.reverse()
    return history


def get_ratios(ticker: str, roic: float | None = None) -> dict:
    t = yf.Ticker(ticker)
    info = t.info
    fi = t.financials
    bs = t.balance_sheet
    cf = t.cashflow

    revenue = _row(fi, "Total Revenue")
    net_income = _row(fi, "Net Income")

    ocf = _first(cf, ["Operating Cash Flow", "Total Cash From Operating Activities"])
    capex = _first(cf, ["Capital Expenditure", "Capital Expenditures"]) or 0
    fcf = (ocf + capex) if ocf is not None else None  # capex is negative

    ebitda = _clean(info.get("ebitda"))
    total_debt = _clean(info.get("totalDebt")) or _first(bs, ["Total Debt"])
    cash = _clean(info.get("totalCash")) or _first(bs, ["Cash And Cash Equivalents"])
    ebit = _first(fi, ["EBIT", "Operating Income"])
    interest = _first(fi, ["Interest Expense", "Interest Expense Non Operating"])
    total_assets = _first(bs, ["Total Assets"])
    accrual = (
        _safe_div((net_income[0] - ocf), total_assets)
        if net_income and ocf is not None and total_assets
        else None
    )

    return {
        "roe": _clean(info.get("returnOnEquity")),
        "roa": _clean(info.get("returnOnAssets")),
        "roic": roic,
        "grossMargin": _clean(info.get("grossMargins")),
        "operatingMargin": _clean(info.get("operatingMargins")),
        "netMargin": _clean(info.get("profitMargins")),
        "currentRatio": _clean(info.get("currentRatio")),
        "quickRatio": _clean(info.get("quickRatio")),
        "debtToEquity": (_clean(info.get("debtToEquity")) or 0) / 100 or None,
        "debtToEbitda": _safe_div(total_debt, ebitda),
        "interestCoverage": _safe_div(ebit, abs(interest) if interest else None),
        "ocf": ocf,
        "fcf": fcf,
        "accrualRatio": accrual,
        "netDebt": (total_debt - cash) if total_debt is not None and cash is not None else None,
        "history": _trend_history(fi, bs),
        "quarterlyHistory": _trend_history(
            t.quarterly_financials, t.quarterly_balance_sheet, quarterly=True
        ),
    }


def get_scores(ticker: str) -> dict:
    t = yf.Ticker(ticker)
    info = t.info
    fi = t.financials
    bs = t.balance_sheet
    cf = t.cashflow

    # --- Altman Z ---
    altman = {"score": None, "zone": None}
    try:
        ta = _first(bs, ["Total Assets"])
        ca = _first(bs, ["Current Assets"])
        cl = _first(bs, ["Current Liabilities"])
        re = _first(bs, ["Retained Earnings"])
        tl = _first(bs, ["Total Liabilities Net Minority Interest", "Total Liabilities"])
        ebit = _first(fi, ["EBIT", "Operating Income"])
        rev = _first(fi, ["Total Revenue"])
        mkt = info.get("marketCap")
        if all(v is not None for v in (ta, ca, cl, re, tl, ebit, rev, mkt)):
            z = (
                1.2 * (ca - cl) / ta
                + 1.4 * re / ta
                + 3.3 * ebit / ta
                + 0.6 * mkt / tl
                + 1.0 * rev / ta
            )
            zone = "Safe" if z > 2.99 else "Grey Zone" if z > 1.81 else "Distress"
            altman = {"score": round(z, 2), "zone": zone}
    except Exception:
        pass

    # --- Piotroski F-Score (current vs previous fiscal year) ---
    piotroski = {"score": None, "signals": {}, "interpretation": None}
    try:
        def year(col: int) -> dict:
            return {
                "netIncome": _first(fi, ["Net Income"], col),
                "totalAssets": _first(bs, ["Total Assets"], col),
                "ocf": _first(cf, ["Operating Cash Flow", "Total Cash From Operating Activities"], col),
                "ltd": _first(bs, ["Long Term Debt"], col) or 0,
                "ca": _first(bs, ["Current Assets"], col),
                "cl": _first(bs, ["Current Liabilities"], col),
                "shares": _first(bs, ["Ordinary Shares Number", "Share Issued"], col),
                "grossProfit": _first(fi, ["Gross Profit"], col),
                "revenue": _first(fi, ["Total Revenue"], col),
            }

        c, p = year(0), year(1)
        required = [c["netIncome"], c["totalAssets"], c["ocf"], p["netIncome"], p["totalAssets"]]
        if all(v is not None for v in required):
            cr_c = _safe_div(c["ca"], c["cl"]) or 0
            cr_p = _safe_div(p["ca"], p["cl"]) or 0
            gm_c = _safe_div(c["grossProfit"], c["revenue"]) or 0
            gm_p = _safe_div(p["grossProfit"], p["revenue"]) or 0
            signals = {
                "roa_positive": c["netIncome"] / c["totalAssets"] > 0,
                "ocf_positive": c["ocf"] > 0,
                "roa_increasing": c["netIncome"] / c["totalAssets"] > p["netIncome"] / p["totalAssets"],
                "accruals_low": c["ocf"] / c["totalAssets"] > c["netIncome"] / c["totalAssets"],
                "leverage_down": c["ltd"] / c["totalAssets"] < (p["ltd"] / p["totalAssets"] if p["totalAssets"] else 0),
                "liquidity_up": cr_c > cr_p,
                "no_dilution": (c["shares"] or 0) <= (p["shares"] or float("inf")),
                "gross_margin_up": gm_c > gm_p,
                "asset_turnover_up": c["revenue"] / c["totalAssets"] > (p["revenue"] / p["totalAssets"] if p["revenue"] else 0),
            }
            score = sum(signals.values())
            piotroski = {
                "score": score,
                "signals": signals,
                "interpretation": "Strong" if score >= 7 else "Neutral" if score >= 4 else "Weak",
            }
    except Exception:
        pass

    return {"altmanZ": altman, "piotroski": piotroski}


def get_ownership(ticker: str) -> dict:
    t = yf.Ticker(ticker)
    info = t.info
    major = t.major_holders

    def parse_pct(val):
        try:
            v = float(str(val).replace("%", "").strip())
            return v * 100 if v <= 1 else v
        except Exception:
            return 0.0

    insider_pct, inst_pct = 0.0, 0.0
    if major is not None and not major.empty:
        try:
            # Newer yfinance: index labels; older: positional rows
            if "insidersPercentHeld" in major.index:
                insider_pct = parse_pct(major.loc["insidersPercentHeld"].iloc[0])
                inst_pct = parse_pct(major.loc["institutionsPercentHeld"].iloc[0])
            else:
                insider_pct = parse_pct(major.iloc[0, 0])
                inst_pct = parse_pct(major.iloc[1, 0])
        except Exception:
            pass
    retail_pct = round(max(0.0, 100 - insider_pct - inst_pct), 2)

    holders_list = []
    inst_holders = t.institutional_holders
    if inst_holders is not None and not inst_holders.empty:
        for _, row in inst_holders.iterrows():
            pct = row.get("pctHeld", row.get("% Out", 0)) or 0
            holders_list.append({
                "name": str(row.get("Holder", "")),
                "shares": int(row.get("Shares", 0) or 0),
                "dateReported": str(row.get("Date Reported", "")),
                "pctHeld": round(float(pct) * (100 if float(pct) <= 1 else 1), 2),
                "value": int(row.get("Value", 0) or 0),
            })

    insider_tx = []
    try:
        tx = t.insider_transactions
        if tx is not None and not tx.empty:
            for _, row in tx.head(20).iterrows():
                text = str(row.get("Text", "") or "")
                insider_tx.append({
                    "name": str(row.get("Insider", "")),
                    "title": str(row.get("Position", "")),
                    "date": str(row.get("Start Date", "")),
                    "type": "Buy" if "Purchase" in text or "Buy" in text else "Sell",
                    "shares": int(row.get("Shares", 0) or 0),
                    "value": int(row.get("Value", 0) or 0),
                })
    except Exception:
        pass

    return {
        "institutionalPct": round(inst_pct, 2),
        "insiderPct": round(insider_pct, 2),
        "retailPct": retail_pct,
        "sharesOutstanding": info.get("sharesOutstanding"),
        "floatShares": info.get("floatShares"),
        "marketCap": info.get("marketCap"),
        "institutionsCount": info.get("institutionsCount") or len(holders_list),
        "topHolders": holders_list[:15],
        "insiderTransactions": insider_tx,
        "congressionalTrades": [],  # filled by Quiver Quantitative when key present
    }


def search(query: str) -> list[dict]:
    try:
        results = yf.Search(query, max_results=8).quotes
        return [
            {
                "ticker": r.get("symbol", ""),
                "name": r.get("longname") or r.get("shortname", ""),
                "exchange": r.get("exchDisp", ""),
            }
            for r in results
            if r.get("quoteType") == "EQUITY"
        ]
    except Exception:
        return []
