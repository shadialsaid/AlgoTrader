"""Finnhub-backed fetchers: company news and analyst recommendations."""

from __future__ import annotations

import datetime
import os

import finnhub

_client: finnhub.Client | None = None


def client() -> finnhub.Client | None:
    global _client
    key = os.environ.get("FINNHUB_API_KEY")
    if not key:
        return None
    if _client is None:
        _client = finnhub.Client(api_key=key)
    return _client


def get_news(ticker: str, days: int = 7) -> list[dict]:
    c = client()
    if c is None:
        return []
    today = datetime.date.today().isoformat()
    from_dt = (datetime.date.today() - datetime.timedelta(days=days)).isoformat()
    articles = c.company_news(ticker, _from=from_dt, to=today)
    return [
        {
            "headline": a["headline"],
            "summary": a.get("summary", ""),
            "source": a["source"],
            "url": a["url"],
            "datetime": a["datetime"],
            "sentiment": a.get("sentiment", "neutral"),
            "type": "news",
        }
        for a in articles[:40]
    ]


def get_recommendations(ticker: str) -> dict:
    c = client()
    if c is None:
        return {"consensus": None, "priceTarget": None}
    reco = c.recommendation_trends(ticker)
    latest = reco[0] if reco else {}
    consensus = {
        "strongBuy": latest.get("strongBuy", 0),
        "buy": latest.get("buy", 0),
        "hold": latest.get("hold", 0),
        "sell": latest.get("sell", 0),
        "strongSell": latest.get("strongSell", 0),
    }
    try:
        target = c.price_target(ticker)
    except finnhub.FinnhubAPIException:
        target = {}
    price_target = {
        "low": target.get("targetLow"),
        "mean": target.get("targetMean"),
        "high": target.get("targetHigh"),
        "median": target.get("targetMedian"),
    }
    return {"consensus": consensus, "priceTarget": price_target}
