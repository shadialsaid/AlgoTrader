"""StockMVP data service — FastAPI app aggregating yfinance, Finnhub, FMP
and Quiver Quantitative. Called by the Next.js API routes.

Run with:  uvicorn main:app --port 8000
"""

from __future__ import annotations

import os

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query

load_dotenv()

from fetchers import finnhub_fetcher, fmp_fetcher, yfinance_fetcher  # noqa: E402

app = FastAPI(title="StockMVP Data Service", version="0.1.0")


def _guard(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except HTTPException:
        raise
    except Exception as exc:  # surface upstream failures as 502
        raise HTTPException(status_code=502, detail=f"{fn.__name__} failed: {exc}") from exc


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/profile/{ticker}")
def profile(ticker: str) -> dict:
    return _guard(yfinance_fetcher.get_profile, ticker.upper())


@app.get("/price/{ticker}")
def price(ticker: str) -> dict:
    return _guard(yfinance_fetcher.get_price, ticker.upper())


@app.get("/financials/{ticker}")
def financials(ticker: str) -> dict:
    return _guard(yfinance_fetcher.get_financials, ticker.upper())


@app.get("/ratios/{ticker}")
def ratios(ticker: str) -> dict:
    roic = fmp_fetcher.get_roic(ticker.upper())
    return _guard(yfinance_fetcher.get_ratios, ticker.upper(), roic=roic)


@app.get("/scores/{ticker}")
def scores(ticker: str) -> dict:
    return _guard(yfinance_fetcher.get_scores, ticker.upper())


@app.get("/estimates/{ticker}")
def estimates(ticker: str) -> dict:
    reco = _guard(finnhub_fetcher.get_recommendations, ticker.upper())
    eps_rows, rev_rows = fmp_fetcher.get_analyst_estimates(ticker.upper())
    return {
        "consensus": reco.get("consensus")
        or {"strongBuy": 0, "buy": 0, "hold": 0, "sell": 0, "strongSell": 0},
        "priceTarget": reco.get("priceTarget")
        or {"low": None, "mean": None, "high": None, "median": None},
        "epsEstimates": eps_rows,
        "revenueEstimates": rev_rows,
        "revisions": {"upgrades": 0, "downgrades": 0, "period": "Last 30 days"},
    }


@app.get("/news/{ticker}")
def news(ticker: str) -> list[dict]:
    return _guard(finnhub_fetcher.get_news, ticker.upper())


@app.get("/ownership/{ticker}")
def ownership(ticker: str) -> dict:
    data = _guard(yfinance_fetcher.get_ownership, ticker.upper())
    data["congressionalTrades"] = congressional(ticker.upper())
    return data


def congressional(ticker: str) -> list[dict]:
    key = os.environ.get("QUIVER_QUANT_KEY")
    if not key:
        return []
    try:
        rows = requests.get(
            f"https://api.quiverquant.com/beta/historical/congresstrading/{ticker}",
            headers={"Authorization": f"Bearer {key}"},
            timeout=10,
        ).json()
        return [
            {
                "representative": r.get("Representative", ""),
                "chamber": "Senate" if r.get("House") == "Senate" else "House",
                "date": r.get("TransactionDate", ""),
                "type": "Purchase" if r.get("Transaction") == "Purchase" else "Sale",
                "amountRange": r.get("Range", ""),
            }
            for r in rows[:25]
        ]
    except Exception:
        return []


@app.get("/search")
def search(q: str = Query(..., min_length=1)) -> list[dict]:
    return _guard(yfinance_fetcher.search, q)
