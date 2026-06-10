# AlgoTrader (StockMVP clone) — Product Audit: Testing, Gaps & UX/UI Recommendations

**Date:** 2026-06-10 · **Build tested:** `claude/sleepy-darwin-p7hxfa` @ `27662dd` (production build, mock-data mode)
**Method:** automated E2E pass with headless Chromium (`stockmvp/e2e-audit.js`), manual visual review of desktop (1440px) and mobile (375px) captures, console-error collection, code review of all routes/components.

---

## 1. Test Results

26 automated checks across every screen and interaction. **23 passed, 3 failed.**

### Passed (highlights)

| Area | Checks |
|---|---|
| Search | Dropdown results, keyboard navigation (↓ + Enter), navigation to stock page |
| Routing | `/stock/aapl` → uppercased `/stock/AAPL/summary` redirect; unknown tab → HTTP 404 |
| Summary | Description Read more/less; all 6 MVP cards with correct values |
| Header | Follow button toggles and persists across reload (localStorage) |
| Compare | Grows to 4 columns; 5th ticker rejected with warning; best-metric green highlight (8 cells); remove works |
| Calculators | DCF slider updates intrinsic value live ($136.66 → $327.80); WACC and SEF sub-tabs render |
| Financials | Trend chart Annual/Quarterly toggle; statement Annual/Quarterly toggle |
| Social | Reddit filter narrows 8 → 2 items |
| Insiders | All 5 sub-tabs render data (10/5/10/4 rows) |
| Mobile 375px | No page-level horizontal overflow; all 10 tabs reachable in scroll strip |

### Failed / findings

| # | Severity | Finding |
|---|---|---|
| F1 | **High** | **Invalid tickers are fabricated, not rejected.** `/stock/ZZZZZZ/summary` renders a fake "ZZZZZZ Corporation" with plausible numbers (mock fallback synthesizes data for any string). A user could base decisions on invented data. Needs ticker validation → styled "symbol not found" state. |
| F2 | Medium | **No deep-linking for sub-tabs.** Insiders/Calculators sub-tabs, statement toggles, and compare selections live in component state only — reload or share a link and the page resets to defaults. Sub-tab should be a query param (`?view=congressional`). |
| F3 | Medium | **Tooltips are hover-only.** Metric info tooltips can't be reached by keyboard or touch (no `tabindex`, no focus trigger) — an accessibility gap, and on mobile the explanations are effectively unreachable. |

### Bugs found in visual/console review

| # | Severity | Bug |
|---|---|---|
| B1 | Medium | **Broken logo image** in the sticky header (and worse on mobile): the Finnhub logo URL fails (404/cert), and the `onError` visibility hack still leaves a broken-image square. Should fall back to a ticker-monogram avatar. |
| B2 | Medium | **404 page is white** — default Next.js not-found page ignores the dark theme entirely (jarring flash). Needs a custom `app/not-found.tsx`. |
| B3 | Low | **No global error boundary** (`app/error.tsx`): an unexpected render error shows Next's default screen instead of the styled `ErrorState`. |
| B4 | Low | `formatPct` guesses fraction-vs-percent by magnitude (`≤1.5 → ×100`). Works for current data but will misformat edge values (e.g. a true 1.6 % stored as `1.6` renders "1.60%", but `1.4` renders "140%"). The API should standardize on fractions and the formatter stop guessing. |
| B5 | Low | Console noise: RSC prefetch failures logged during fast navigation, and the failing logo fetch logs cert errors on every page. Cosmetic, but pollutes monitoring. |
| B6 | Info | The header price "flash" relies on the mock's sine-wobble; with a real feed it works, but the two `useEffect`s tracking `prevPrice` are fragile and worth consolidating. |

---

## 2. Missing Screens

### Missing vs. the PRD (small)

The PRD is ~95 % implemented. Remaining deltas:

1. **Styled 404 / not-found screen** (PRD's "never show a blank/unstyled page" spirit).
2. **Earnings-quality sector benchmarks** — gauges show static benchmark text rather than per-sector values.
3. **Estimate revisions** are static placeholders in live mode (Finnhub revisions endpoint not wired).

### Missing vs. a complete product (prioritized)

| Priority | Screen | Why it matters |
|---|---|---|
| **P0** | **Price history chart** (1D/1W/1M/1Y/5Y with volume) | A stock app without a price chart is the most glaring absence — every comparable product leads with it. Natural home: Summary tab top or a new "Chart" tab. |
| **P0** | **Watchlist screen** | The Follow button stores tickers… that are viewable nowhere. Needs `/watchlist` with a mini-table (price, day change, market cap, P/E) and remove actions. The home page should surface it for returning users. |
| **P1** | **Symbol-not-found screen** | Pairs with bug F1: invalid ticker → friendly "We couldn't find ZZZZZZ" with search box and popular tickers. |
| **P1** | **Earnings calendar / events screen** | Next earnings date, ex-dividend date, splits. High-value, cheap from yfinance (`calendar`). |
| **P1** | **Dividend history screen** | Yield is shown, but no payout history/growth-streak chart despite a "Dividend" MVP card. |
| **P2** | **Screener / discovery page** | Real StockMVP markets "search 45,000+ companies with quality scores". A filter-by-metric table (sector, P/E, yield, Z-score…) turns the app from lookup tool into discovery tool. |
| **P2** | **Sector / peers screen** | Auto-populated peer comparison (same industry) instead of manual-only Compare. |
| **P2** | **ESG score screen** | Present in the real product's summary; absent here. |
| **P3** | **Settings screen** | Theme toggle (dark is now the only theme), default tab, currency/number format. |
| **P3** | **About/methodology page** | Explains Z-Score, F-Score, DCF assumptions and data sources/delays — builds trust and is where the "not investment advice" disclaimer belongs. |
| **P3** | **Auth/profile** | Explicit PRD non-goal, but required before watchlists can sync across devices. |

---

## 3. UX Enhancements (prioritized)

1. **Validate tickers at the search boundary** (fixes F1): only navigate to known symbols; otherwise show the not-found screen.
2. **Put state in the URL** (fixes F2): sub-tabs, statement toggles, compare list (`/compare?vs=MSFT,GOOGL`) — makes every view shareable and back-button friendly.
3. **Make the Summary tab answer "so what?"** — the MVP cards show raw numbers with no judgement. Add per-card verdict chips (e.g. Valuation: "Premium vs sector") and trend arrows vs. last year, so a novice gets a read in 5 seconds.
4. **Cross-link the tabs**: clicking "Altman Z 12.84" on Summary should jump to Financials' gauge; ROE card → Profitability. Currently every tab is a dead end.
5. **Searchable from anywhere**: `/` or `Cmd+K` focuses search (command-palette pattern); recent-ticker history under the search box.
6. **Loading → content stability**: skeletons exist, but cards pop in at slightly different times (profile/ratios/scores resolve separately). Group the Summary requests (`Promise.all` server-side or SWR `fallback`) so the grid appears once.
7. **Compare improvements**: prefill suggestions ("Compare with peers: MSFT, GOOGL…"), allow clicking a column header to navigate to that stock, and persist the set per base ticker rather than globally.
8. **DCF/WACC handoff**: the WACC result says "use as the discount rate in the DCF" — make it a one-click "Apply to DCF" button; persist calculator inputs per ticker (the Zustand store already has `dcfParams`, but the DCF tab doesn't read/write it).
9. **Numbers should explain themselves on touch devices**: replace hover-only tooltips with click-to-open popovers (also fixes F3).
10. **Empty/edge states**: zero congressional trades, no dividend (show "—" with "does not pay a dividend" note rather than 0.00 %), stale mock-data banner explaining how to start the live data service.
11. **Stale-data transparency**: show "as of" timestamps on price and statements; the `asOf` field already exists in the API but is never rendered.

## 4. UI Enhancements (prioritized)

1. **Custom dark 404 + error screens** (fixes B2/B3) — match brand, offer search + popular tickers.
2. **Logo fallback avatar** (fixes B1): colored circle with ticker initials when the image fails; also removes console noise.
3. **Hierarchy on Summary**: all six MVP cards weigh the same. Consider a hero row (price chart + valuation verdict) with the remaining cards below; or color-tint card headers by health (green/amber/red) for scannability.
4. **Gauges**: arcs are decorative-only — add min/max scale labels and a benchmark tick mark so "146.25%" has visual context; the ROE gauge currently clips at an arbitrary max.
5. **Mobile header**: company name truncates to "Apple I…" while badges keep full width; stack name above badges at <640px and shrink the Mock-data badge.
6. **Tables**: add column sorting (holders, insider trades), zebra striping is absent and row hover (`bg-neutral-50`) is nearly invisible on dark — use `bg-neutral-100`. Right-align numeric headers with their cells (already done) but add thousands separators in the statements (e.g. "$439.82B" is fine, but raw quarterly EPS rows show "$0.00").
7. **Charts**: bar charts lack value labels on hover-less mobile — add a compact data-label mode under 640px; consider a sparkline inside each MetricCard for 5-year context.
8. **Consistent sub-tab pattern**: Calculators and Insiders use pills, Financial statements use a bordered toggle, TrendChart uses another toggle — unify into one segmented-control component.
9. **Focus states**: keyboard focus is browser-default; add `focus-visible:ring-2 ring-brand` to buttons/pills/links for visible dark-theme focus.
10. **Micro-polish**: animate number transitions in the DCF output, fade the price-flash, add `scroll-margin` so the sticky header doesn't cover anchored content, and fade the tab strip edges on mobile to signal scrollability.

---

## 5. Suggested implementation order

1. **Quick wins (hours):** custom 404/error pages, logo fallback, ticker validation + not-found state, row-hover fix, focus rings, "as of" timestamps.
2. **Sprint 1:** price history chart, watchlist screen, URL-state for sub-tabs/compare, click-popover tooltips.
3. **Sprint 2:** earnings calendar + dividend history, peers auto-compare, summary verdict chips, segmented-control unification.
4. **Sprint 3:** screener, ESG, settings (incl. light theme), methodology page.

---

*Repro: `cd stockmvp && npm run build && npm start`, then `node e2e-audit.js` (uses the preinstalled Chromium at `/opt/pw-browsers`).*
