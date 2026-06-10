"""SEC EDGAR helpers. EDGAR requires a descriptive User-Agent header and
allows up to 10 requests/second."""

from __future__ import annotations

import requests

HEADERS = {"User-Agent": "StockMVP research app contact@example.com"}
BASE = "https://data.sec.gov"

_ticker_map: dict[str, str] | None = None


def cik_for_ticker(ticker: str) -> str | None:
    """Resolve a ticker to a zero-padded CIK using the SEC's mapping file."""
    global _ticker_map
    try:
        if _ticker_map is None:
            data = requests.get(
                "https://www.sec.gov/files/company_tickers.json",
                headers=HEADERS,
                timeout=10,
            ).json()
            _ticker_map = {
                row["ticker"].upper(): str(row["cik_str"]).zfill(10)
                for row in data.values()
            }
        return _ticker_map.get(ticker.upper())
    except Exception:
        return None


def get_company_facts(ticker: str) -> dict | None:
    """Raw XBRL company facts — useful for point-in-time fundamentals."""
    cik = cik_for_ticker(ticker)
    if not cik:
        return None
    try:
        return requests.get(
            f"{BASE}/api/xbrl/companyfacts/CIK{cik}.json", headers=HEADERS, timeout=15
        ).json()
    except Exception:
        return None
