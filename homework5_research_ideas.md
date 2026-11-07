# Module 5 Homework — Three Stock Research Ideas
**Course:** SMA Zoomcamp 2026 Cohort — Homework 5 (Module 5: Automation & New Ideas)
**Status:** Exploratory proposals only. These are ideas worth investigating, not claims that they will be profitable. Each proposal follows the required structure: market & scope, investment thesis, potential edge, data & sources, research approach, validation & risks.

The three ideas are intentionally different in economic mechanism, market, data source, and horizon:
1. Local-market information edge (German small caps, fundamental, 3–9 months)
2. Relative-value pair trade (Adidas vs. Puma, weeks–months, price relationship)
3. Sector demand signal (Steam engagement → game publisher revenue, quarterly, alternative data)

---

## Idea 1 — Local-language macro signals for German small caps (SDAX)

### Market and scope
- **Market/country:** Germany, Frankfurt Stock Exchange (Xetra).
- **Universe:** SDAX small caps (~70 companies, Prime Standard, free-float ranked below MDAX) plus selected General Standard/Scale names with market caps of roughly €150M–€2B. Focus on export-oriented industrial sectors: machinery, automotive supply, chemicals, electrical equipment.
- **Investment horizon:** Medium-term, 3–9 months. Positions are built around leading-indicator releases and held through the next earnings announcement; this is not an intraday or purely technical idea.

### Investment thesis
German small caps derive a large share of revenue from domestic industrial supply chains. Leading indicators — Bundesbank industrial orders by sector, the Ifo sector business climate, and regional chamber-of-commerce reports — inflect 1–3 quarters before those changes appear in reported earnings, because they capture order-book movements in real time. Consensus models for small caps extrapolate the last reported quarter and are updated by only a few analysts, so prices tend to underreact to an indicator turn until earnings confirm it. Expectation: stocks in sectors where the leading indicator improves outperform their sector over the following two quarters; stocks in deteriorating sectors underperform.

### Potential edge
The edge is informational and interpretive, not speed. Analyst coverage is sparse (many SDAX names have one or two estimates, or none), English-language quantitative models under-scrape German-language disclosures (Hauptversammlung comments, management interviews in local trade press, German annual reports), and information diffuses slowly through small-cap stocks. An investor who reads the local-language sources can form a sector view before consensus catches up.

### Data and sources
**Checked / publicly available (general knowledge):**
- SDAX composition and rules (~70 Prime Standard small caps on Xetra, quarterly review) — Stoxx index factsheet.
- Bundesbank industrial orders by sector, published in the Monatsbericht (public, free).
- Ifo sector business climate indices (public).

**Still to verify:**
- Exact publication lag of Bundesbank orders data (believed ~4–6 weeks; must confirm data is stale or fresh at trade date).
- Availability of historical SDAX earnings dates and consensus estimates (Refinitiv/FactSet or free broker sources) going back ≥5 years.
- Depth of Ifo sector history for a backtest.
- Round-trip trading costs and liquidity for the smallest SDAX members.

### Research approach
Build a quarterly sector score: z-score of (3-month change in Bundesbank sector orders + change in Ifo sector climate). Each quarter, rank SDAX stocks within their sector by the score, adjusted for the latest earnings surprise vs consensus. Go long the top quintile and short the bottom quintile (long-only top bucket if shorting is impractical); hold until the next earnings release or a maximum of 3 months; rebalance quarterly. The signal is "indicator-implied earnings direction vs latest consensus," and the investment decision is add/trim positions ahead of earnings. This fits because the thesis is about leading economic indicators, not chart patterns.

### Validation and risks
- **Benchmark:** equal-weighted SDAX (or SDAX total return) and a random-sector long–short portfolio.
- **Reject the idea if:** the information coefficient of the indicator vs next-quarter earnings is not significantly positive after ~0.5% round-trip costs; there is no pre-earnings drift; results are driven by a single sector or crisis year (e.g., 2022 energy shock).
- **Key risks:** publication delays (data may be stale by trade date), low liquidity/wide spreads in small caps, small sample (quarterly observations), transaction costs eroding the edge.

---

## Idea 2 — Relative-value pair trade: Adidas vs. Puma

### Market and scope
- **Market/country:** Germany, Frankfurt Stock Exchange (Xetra), EUR-denominated.
- **Universe:** Two large-cap sportswear stocks, Adidas (XETR: ADS) and Puma (XETR: PUM), headquartered in the same region (Herzogenaurach area), with overlapping supply chains (Asia production) and demand (US, China, EMEA athleisure and football/tournament calendar).
- **Investment horizon:** Weeks to a few months. Beta-neutral relative-value positions; rebalance when the z-score normalizes or a stop-loss triggers.

### Investment thesis
Adidas and Puma face the same macro demand and similar input costs, so their price ratio should be anchored by relative fundamentals (revenue growth, gross margin, inventory). When the ratio diverges sharply without a corresponding fundamental divergence — for example, one brand suffers a short-term sentiment shock (celebrity-partnership fallout, a single quarterly miss) while the other does not — the gap tends to close as sentiment normalizes. Expectation: mean reversion of the ADS/PUM price ratio after exogenous, idiosyncratic shocks, not after structural changes in either business.

### Potential edge
Pair trading cancels German equity beta, EUR consumer-sector risk, and shared supply-chain exposure; the residual is idiosyncratic brand momentum. Most investors evaluate each name in isolation, so the cross-stock relationship is under-monitored. The edge comes from disciplined entry/exit rules and a hard fundamental break rule, not from forecasting the market direction.

### Data and sources
**Checked / publicly available (general knowledge):**
- ADS and PUM both listed on Xetra, EUR-denominated (trading data).
- Both publish quarterly revenue, gross margin, and inventory figures.

**Still to verify:**
- Cointegration of the ADS/PUM price ratio over 5+ years of daily prices (Engle–Granger test on rolling windows).
- Historical sell-side consensus and guidance for both companies.
- Comparability of inventory reporting (days of inventory, units) between the two.
- Short-borrow fees and liquidity for Puma, the smaller of the two.

### Research approach
Signal: rolling z-score of log(ADS price / PUM price) over 60–120 days, only traded when the pair passes a rolling cointegration test (Engle–Granger, p < 0.05). Entry: long the cheaper leg / short the richer leg when |z| > 2, equal EUR notional on each side. Exit at z = 0; hard stop at |z| > 3.5. Fundamental break rule: close immediately if one company cuts full-year guidance while the other raises it, or if inventory days diverge by more than ~30% (the relationship may have structurally broken). Decision signal: z-score + fundamental health check; investment decision: establish/close beta-neutral pair. Rebalanced weekly. This fits because it tests mean reversion in an economically linked pair.

### Validation and risks
- **Benchmark:** buy-and-hold the pair (net-zero beta) vs DAX total return; also a naive always-long-the-cheaper-leg rule.
- **Reject the idea if:** no positive net return after ~0.15% one-way transaction costs and borrow fees, or if the half-life of mean reversion exceeds the holding horizon.
- **Key risks:** structural brand break (e.g., an Adidas/Yeezy-type event), divergence can persist for months (momentum), borrow costs, imperfect match (size, US exposure, brand cycles differ).

---

## Idea 3 — Steam player engagement as a leading indicator for listed game publishers

### Market and scope
- **Market/country:** Global PC gaming; listed publishers with meaningful PC revenue (e.g., Electronic Arts, Take-Two Interactive, Ubisoft, Embracer Group, Krafton, Nexon).
- **Universe:** Large- to mid-cap publishers; signal is most valuable for PC-heavy names with limited analyst coverage.
- **Investment horizon:** Quarterly (1–3 months ahead of earnings); signal built monthly and positions held through the next earnings announcement.

### Investment thesis
Engagement (monthly active users, hours played, concurrent players for key franchises) leads monetization: live-service revenue — battle passes, DLC, in-game purchases — correlates with the size and activity of the installed player base one to two quarters ahead. Investor models largely extrapolate last quarter's revenue, and engagement inflections are not systematically priced until earnings confirm them. Expectation: quarters in which Steam engagement for a publisher's top PC franchises grows ahead of earnings see positive revenue surprises; engagement declines precede misses.

### Potential edge
The data is public but unstructured (SteamDB concurrent players, Twitch/YouTube hours); sell-side models rarely incorporate it. The edge is largest for mid-cap publishers with thin coverage, and it is interpretive: distinguishing engagement driven by a new release (durable if retention holds) from a temporary spike (sale, free weekend).

### Data and sources
**Checked / publicly available (general knowledge):**
- SteamDB publishes public concurrent player counts per game and platform-wide records (e.g., Steam's January 2026 peak of ~42M concurrent users).
- Major publishers are listed: EA (NASDAQ), Take-Two (NASDAQ), Ubisoft (Paris), Embracer (Stockholm), Krafton (KRX), Nexon (TSE).

**Still to verify:**
- Steam API coverage per title (public app IDs vs private titles) and availability of long enough history (≥3–4 years).
- Whether publishers disclose PC vs console vs mobile revenue splits (often they do not).
- Historical earnings dates and consensus estimates for each publisher.
- Whether publisher-level engagement actually leads revenue (the core hypothesis, untested).

### Research approach
For each publisher, aggregate monthly average concurrent players (SteamDB) across its top 5–10 PC titles; compute 3-month momentum; each month, rank publishers by engagement momentum relative to consensus direction. Go long the top tercile and short the bottom tercile (long-only top tercile if shorting is impractical); hold through the next earnings announcement; rebalance monthly. Decision signal: engagement momentum vs consensus; investment decision: add/trim ahead of earnings. This fits because it tests whether a leading behavioral signal predicts a known accounting outcome (quarterly revenue).

### Validation and risks
- **Benchmark:** equal-weighted publisher index (or S&P 500 / STOXX Europe 600 for European names); also a random-portfolio permutation test.
- **Reject the idea if:** engagement momentum has no significant correlation with next-quarter revenue surprises after transaction costs, or if the relationship holds only during COVID-era outliers.
- **Key risks:** Steam captures PC only (console/mobile missing); publishers don't disclose PC revenue splits; the signal may already be priced in by quant funds; free-weekend/sale spikes create noise; release-cycle concentration makes revenue lumpy around launches; liquidity for smaller European names.

---

## Summary
| Idea | Mechanism | Market | Data source | Horizon |
|------|-----------|--------|-------------|---------|
| 1 | Local-language information edge | German small caps (SDAX) | Bundesbank/Ifo orders & climate | 3–9 months |
| 2 | Relative-value mean reversion | Adidas vs Puma (Xetra) | Price ratio + fundamentals | Weeks–months |
| 3 | Leading behavioral demand signal | Global game publishers | Steam engagement | Quarterly |

**Next step (if any idea is pursued):** collect the cheapest available history first (SDAX earnings + indicator data; ADS/PUM daily prices; SteamDB title counts) and run the validation test before allocating capital. Each idea has a plausible failure mode — that is the point of the test.