"""Financial Modeling Prep fetchers: ROIC (key metrics) and analyst estimates."""

from __future__ import annotations

import os

import requests

BASE = "https://financialmodelingprep.com/api/v3"


def _key() -> str | None:
    return os.environ.get("FMP_API_KEY")


def get_roic(ticker: str) -> float | None:
    key = _key()
    if not key:
        return None
    try:
        data = requests.get(
            f"{BASE}/key-metrics/{ticker}?limit=5&apikey={key}", timeout=10
        ).json()
        return data[0].get("roic") if isinstance(data, list) and data else None
    except Exception:
        return None


def get_analyst_estimates(ticker: str) -> tuple[list[dict], list[dict]]:
    """Returns (epsEstimates, revenueEstimates) rows."""
    key = _key()
    if not key:
        return [], []
    try:
        data = requests.get(
            f"{BASE}/analyst-estimates/{ticker}?apikey={key}", timeout=10
        ).json()
        if not isinstance(data, list):
            return [], []
        eps_rows, rev_rows = [], []
        for row in data[:4]:
            period = str(row.get("date", ""))[:4]
            eps_rows.append({
                "period": f"FY{period}",
                "low": row.get("estimatedEpsLow"),
                "mean": row.get("estimatedEpsAvg"),
                "high": row.get("estimatedEpsHigh"),
                "actual": None,
            })
            rev_rows.append({
                "period": f"FY{period}",
                "low": row.get("estimatedRevenueLow"),
                "mean": row.get("estimatedRevenueAvg"),
                "high": row.get("estimatedRevenueHigh"),
                "actual": None,
            })
        return eps_rows, rev_rows
    except Exception:
        return [], []
