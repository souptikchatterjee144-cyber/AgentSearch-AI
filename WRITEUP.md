# AgentSearch AI · Project Write-Up

**Team Code Castle** · Souptik Chatterjee (team leader) and Rahul Biswas (team member)  
**Hack the Flame 2.0**

## Problem
Search agents often download entire web pages, PDFs, or 10-K filings into the model context, wasting tokens, hitting context limits, and exposing the model to prompt injections or stale/unverified claims.

## Solution
AgentSearch AI is a local TypeScript HTTP engine (`POST /find`, `POST /inspect`, `POST /open`) that separates discovery, structure inspection, and selective slice retrieval:

1. **FIND (`/find`)**: Routes queries across specialized and fallback providers (You.com Search API via `you_com_api` as primary web search, SEC EDGAR with `FilingSummary.xml` `R*.htm` balance-sheet fragments, Harvard CAP, ACL Anthology, MDN, Wikipedia, and optional Tavily/Brave fallback), deduplicates results, and ranks up to 10 sources by term coverage, role vocabulary, freshness, and trust heuristics. Compound multi-hop queries are split into sub-clauses within the `/find` deadline.
2. **INSPECT (`/inspect`)**: Downloads and parses static HTML into heading-grouped sections and header-preserving table chunks, returning a bounded outline (up to 16 slices with token estimates and safety/access warnings).
3. **OPEN (`/open`)**: Returns only the requested `slice_id` with its source URL citation and date, keeping downstream model context small.

## Security & Reliability
- Public IPv4 HTTP(S) only, pinned DNS, max 3 revalidated redirects, 5 MB document cap, 64/256 KiB response limits, and a FIFO bounded request queue (`Capacity`, 8 active / 40 waiting).
- Scripts are stripped; external text is treated as untrusted data; `.env` secrets are never logged or committed.

## Verification & Honest Results
- **Local tests**: 56/56 passing (`npm test`), `npx tsc --noEmit` exits 0, and `MODE=check` passes.
- **Official benchmark**: The official final run solved **1 of 51** (earlier practice runs: 1/8, 2/14, 2/40, 3/40, 4/40).
- **Produck**: Produck was installed after the build and final run. It was used post-run to draw the Hack the Flame 2.0 theme (`/draw-theme`), run `find-workflow` for a search engine readiness check, and save the verification workflow (`save-workflow`).

## Known Limitations & Next Steps
- **Source discovery**: Public queries without specialized matches can still select off-target pages, and multi-hop compound queries need stronger entity bridging inside `/find`.
- **Slice selection**: Ranking the exact holding, quote, or comparative financial row within large documents remains brittle when multiple sections share query terms.
- **Table extraction**: Complex multi-year tables and non-standard HTML table layouts can still lose context or exceed compact slice budgets.
- **Next steps**: Improve passage-level reranking for legal holdings and comparative tables, add semantic/embedding-based slice scoring, and support controlled browser rendering for JS-gated pages.
