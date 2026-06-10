/* One-shot E2E audit for the AlgoTrader stock dashboard.
 * Run: node e2e-audit.js  (expects `next start` on :3000) */
const { chromium } = require('playwright')

const results = []
const consoleErrors = []
function pass(name, ok, note = '') {
  results.push({ name, ok, note })
}

;(async () => {
  const b = await chromium.launch({
    executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
    args: ['--no-sandbox'],
  })
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } })
  const p = await ctx.newPage()
  p.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200))
  })
  p.on('pageerror', (e) => consoleErrors.push('PAGEERROR: ' + e.message.slice(0, 200)))

  // 1. Home search flow
  await p.goto('http://localhost:3000/', { waitUntil: 'networkidle' })
  await p.getByPlaceholder(/Search any US ticker/).fill('MS')
  await p.waitForTimeout(600)
  const dropdownItems = await p.locator('ul button').count()
  pass('Search dropdown shows results', dropdownItems > 0, `${dropdownItems} items`)
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  await p
    .waitForURL(/\/stock\/.+\/summary/, { timeout: 8000 })
    .then(() => pass('Search → Enter navigates to stock page', true, p.url()))
    .catch(() => pass('Search → Enter navigates to stock page', false, p.url()))

  // 2. Redirect + case normalization
  await p.goto('http://localhost:3000/stock/aapl', { waitUntil: 'networkidle' })
  pass(
    'Lowercase /stock/aapl redirects to /summary uppercased',
    p.url().includes('/stock/AAPL/summary'),
    p.url()
  )

  // 3. Read more expander
  await p.goto('http://localhost:3000/stock/AAPL/summary', { waitUntil: 'networkidle' })
  const readMore = p.getByRole('button', { name: 'Read more' })
  if (await readMore.count()) {
    await readMore.click()
    pass(
      'Description Read more / Read less toggles',
      (await p.getByRole('button', { name: 'Read less' }).count()) > 0
    )
  } else pass('Description Read more / Read less toggles', false, 'button not found')

  // 4. Follow button toggles + persists
  await p.getByRole('button', { name: 'Follow', exact: true }).click()
  const following = await p.getByRole('button', { name: 'Following' }).count()
  await p.reload({ waitUntil: 'networkidle' })
  await p.waitForTimeout(500)
  const persisted = await p.getByRole('button', { name: 'Following' }).count()
  pass('Follow toggles and persists across reload', following > 0 && persisted > 0)

  // 5. Compare interactions
  await p.goto('http://localhost:3000/stock/AAPL/compare', { waitUntil: 'networkidle' })
  const addTicker = async (t) => {
    await p.getByPlaceholder(/Add ticker/).fill(t)
    await p.getByRole('button', { name: 'Add' }).click()
    await p.waitForTimeout(700)
  }
  await addTicker('MSFT')
  await addTicker('GOOGL')
  await addTicker('NVDA')
  const cols = await p.locator('thead th').count()
  pass('Compare grows to 4 ticker columns', cols === 5, `${cols - 1} ticker cols`)
  await addTicker('META')
  pass(
    '5th ticker rejected with warning',
    (await p.getByText(/Maximum of 4 tickers/).count()) > 0
  )
  const greenCells = await p.locator('td.bg-accent-light').count()
  pass('Best-value cells highlighted green', greenCells > 0, `${greenCells} cells`)
  await p.getByRole('button', { name: 'Remove MSFT' }).click()
  await p.waitForTimeout(400)
  pass('Remove ticker works', (await p.locator('thead th').count()) === 4)
  await p.getByRole('button', { name: 'Remove GOOGL' }).click()
  await p.getByRole('button', { name: 'Remove NVDA' }).click()

  // 6. Invalid ticker behaviour
  await p.goto('http://localhost:3000/stock/ZZZZZZ/summary', { waitUntil: 'networkidle' })
  const fakeName = await p.getByText('ZZZZZZ Corporation').count()
  pass(
    'Invalid ticker rejected (no fabricated company)',
    fakeName === 0,
    fakeName ? 'BUG: mock fabricates "ZZZZZZ Corporation"' : 'ok'
  )

  // 7. Unknown tab route → 404
  const resp = await p.goto('http://localhost:3000/stock/AAPL/nonexistent', {
    waitUntil: 'networkidle',
  })
  pass(
    'Unknown tab returns 404',
    resp.status() === 404,
    `status ${resp.status()} — default unstyled Next 404 page`
  )
  await p.screenshot({ path: '/tmp/test-shots/404.png' })

  // 8. Calculators
  await p.goto('http://localhost:3000/stock/AAPL/calculators', { waitUntil: 'networkidle' })
  const ivBefore = await p.locator('.text-3xl').first().textContent()
  await p.locator('input[type=range]').first().fill('30')
  await p.waitForTimeout(300)
  const ivAfter = await p.locator('.text-3xl').first().textContent()
  pass('DCF slider updates intrinsic value live', ivBefore !== ivAfter, `${ivBefore} → ${ivAfter}`)
  await p.getByRole('button', { name: 'WACC Calculator' }).click()
  pass('WACC tab renders with outputs', (await p.getByText('Cost of Equity').count()) > 0)
  await p.getByRole('button', { name: 'SEF' }).click()
  pass('SEF tab renders', (await p.getByText('Implied Annual Return').count()) > 0)

  // 9. Financials toggles
  await p.goto('http://localhost:3000/stock/AAPL/financials', { waitUntil: 'networkidle' })
  const q = p.getByRole('button', { name: 'Quarterly' })
  await q.first().click()
  await p.waitForTimeout(400)
  pass('Trend chart Quarterly toggle shows quarter labels', (await p.getByText('Q2 26').count()) > 0)
  await q.nth(1).click()
  await p.waitForTimeout(300)
  pass(
    'Income statement Quarterly toggle shows quarter columns',
    (await p.getByText('2025-03-29').count()) > 0
  )

  // 10. Social filters
  await p.goto('http://localhost:3000/stock/AAPL/social', { waitUntil: 'networkidle' })
  const allCount = await p.locator('a[href="https://example.com/article"]').count()
  await p.getByRole('button', { name: 'Reddit', exact: true }).click()
  await p.waitForTimeout(300)
  const redditCount = await p.locator('a[href="https://example.com/article"]').count()
  pass(
    'Social feed Reddit filter narrows list',
    redditCount < allCount && redditCount > 0,
    `${allCount} → ${redditCount}`
  )

  // 11. Insiders sub-tabs
  await p.goto('http://localhost:3000/stock/AAPL/insiders', { waitUntil: 'networkidle' })
  for (const sub of ['Top Holders', 'Insider Trading', 'Institutional', 'Congressional']) {
    await p.getByRole('button', { name: sub }).click()
    await p.waitForTimeout(300)
    const rows = await p.locator('tbody tr').count()
    pass(`Insiders sub-tab "${sub}" renders rows`, rows > 0, `${rows} rows`)
  }

  // 12. Sub-tab deep-linking
  await p.getByRole('button', { name: 'Congressional' }).click()
  await p.reload({ waitUntil: 'networkidle' })
  const backToOverview = (await p.getByText('Ownership Breakdown').count()) > 0
  pass(
    'Sub-tab state survives reload (URL deep-linking)',
    !backToOverview,
    backToOverview ? 'GAP: resets to Overview — sub-tab not in URL' : 'ok'
  )

  // 13. Estimates page
  await p.goto('http://localhost:3000/stock/AAPL/estimates', { waitUntil: 'networkidle' })
  pass('Estimates: price target bar renders', (await p.getByText('Lowest target').count()) > 0)

  // 14. Mobile 375px checks
  const m = await b.newContext({ viewport: { width: 375, height: 800 } })
  const mp = await m.newPage()
  mp.on('console', (x) => {
    if (x.type() === 'error') consoleErrors.push('MOBILE: ' + x.text().slice(0, 150))
  })
  await mp.goto('http://localhost:3000/stock/AAPL/summary', { waitUntil: 'networkidle' })
  const hScroll = await mp.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  )
  pass(
    'Mobile 375px: no page-level horizontal overflow',
    !hScroll,
    hScroll ? 'BUG: body scrolls horizontally' : 'ok'
  )
  const tabsVisible = await mp.locator('nav a').count()
  pass('Mobile: all 10 tabs present in scroll strip', tabsVisible === 10, `${tabsVisible} tabs`)
  await mp.screenshot({ path: '/tmp/test-shots/mobile-summary.png', fullPage: true })
  await mp.goto('http://localhost:3000/stock/AAPL/financials', { waitUntil: 'networkidle' })
  await mp.screenshot({ path: '/tmp/test-shots/mobile-financials.png', fullPage: true })
  await mp.goto('http://localhost:3000/', { waitUntil: 'networkidle' })
  await mp.screenshot({ path: '/tmp/test-shots/mobile-home.png', fullPage: true })

  // 15. Tooltip keyboard accessibility
  await p.goto('http://localhost:3000/stock/AAPL/snapshot', { waitUntil: 'networkidle' })
  const tooltipFocusable = await p.evaluate(() => {
    const tip = document.querySelector('[role=tooltip]')
    return tip ? tip.parentElement.getAttribute('tabindex') !== null : null
  })
  pass(
    'Tooltips keyboard-accessible',
    tooltipFocusable === true,
    'hover-only — no tabindex/focus trigger'
  )

  console.log('\n=== RESULTS ===')
  for (const r of results)
    console.log(`${r.ok ? 'PASS' : 'FAIL'} | ${r.name}${r.note ? ' — ' + r.note : ''}`)
  console.log(`\n=== CONSOLE ERRORS (${consoleErrors.length}) ===`)
  ;[...new Set(consoleErrors)].slice(0, 10).forEach((e) => console.log(' -', e))
  await b.close()
})().catch((e) => {
  console.error('SCRIPT FAIL:', e.message)
  process.exit(1)
})
