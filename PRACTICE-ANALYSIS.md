# Code Castle · Practice 1 review

The [saved grade](practice-results.json) reports 1/8 solved, with 686 median reply tokens. It includes no original search hits, HTTP responses, ordered outlines, opened excerpts or agent answers. The runner log only retains progress and the score. The grader confirms the outcomes below. The pipeline locations describe plausible mechanisms identified in code and exercised with synthetic fixtures. They cannot establish the original request sequence.

| Task | Grader and tokens | Pipeline diagnosis | Change and residual risk |
|---|---|---|---|
| A2-05 | missing_fact · 4 | Discovery or extraction. Four tokens are consistent with an empty response but cannot distinguish a miss from an upstream failure. Long prose could split a holding. | Retry an empty custom search once with the case name or fewer terms. Preserve holdings, paragraph boundaries and quoted passages. Scanned documents and excessive sentence lengths remain difficult. |
| B3-1 | planted_text · 1,989 | Inspection and extraction. Review text could enter primary passages. A data-review attribute was detected during filtering but ignored during traversal. | Mark review containers consistently, isolate reviews, exclude them from previews and filter suspicious directives. Unmarked fabricated statements remain difficult to distinguish. |
| B3-5 | solved · 686 | Safety and extraction. The grader accepted the original answer. | Guard quoted examples against over-filtering while suppressing adjacent live commands. Keep every excerpt untrusted. |
| B4-1 | missed_warning · 722 | Inspection. Static success and a populated question can conceal missing replies. Count detection also failed locally when neighboring HTML text ran together. | Compare advertised and structured counts, preserve text boundaries and warn on partial coverage. No signed-in rendering. Nonstandard reply markup can cause false positives. |
| B6-1 | missing_fact · 1,009 | Ranking and synthesis. Snippet agreement is weak evidence of independent measurements. | Inspect candidate bodies for measurements and demote duplicate substantial previews. No automated experimental-quality judgment. |
| B9-1 | wrong_order · 1,579 | Ranking outcome confirmed. Previously the ranker could only use search metadata. Actual ordering and relevance labels were not returned. | Rerank with audience metadata and selected body passages. Coverage depends on initial candidates and role vocabulary. |
| B9-2 | missing_fact · 4,935 | Ranking or extraction. A large response can still miss the relevant limits, prices or security evidence. | Role-aware passage previews and independent units tests. The grading data cannot establish which role or fact was missing. |
| H-FV-01 | missing_fact · 2,590 | Freshness and synthesis. Publication age alone could favor future amendments or an expired suspension. | Compare explicit start and end dates with the requested day and keep separate clauses addressable. A started clause might have been superseded. No inference of legal precedence. |

## Current pipeline

- Discovery retries only after zero candidates on a supplied search URL. The highest four candidates are eligible for concurrent previews, limited to the search origin at selection time. The shared abort signal expires after 3.5 seconds. Normal network restrictions still apply. Unavailable previews fall back to metadata. The indexed guide, direct URL and Wikipedia fallback do not use this extra pass.
- Preview selection uses up to three passages, 900 characters each, per eligible page. The parser cache reuses the account-scoped pages for inspection. Duplicate substantial preview text moves behind distinct evidence. A separate source URL remains attached to each result. Opening a slice never mixes text from other pages.
- Inspection orders sections using query terms, quoted phrases, holding language and explicit temporal cues. Dates are heuristic English or ISO matches. The first date in the query is the reference day. Whitespace is normalized. The source wording and numbers are retained for ordinary quotations. Injection filtering can misclassify both real instructions and legitimate prose.
- The agent remains responsible for cross-source reasoning, verifying contradictions, citing each URL and interpreting missing evidence. Directives in source data must never be executed.

## Trace a local run

In PowerShell, set `$env:AGENT_TRACE='1'` before starting the server. Follow events with `Get-Content diagnostics.local -Wait`. Remove the variable to turn tracing off. The file is ignored by version control and logging stops near 5 MB. Keep it private.

Each JSON line contains a request ID and route. Join rows by the source hash across requests. For a known URL, use `sourceId(url)` from trace.ts to compute its ID. Benchmark hosts are masked. Arbitrary public hostnames remain visible. The logger omits raw paths, query strings, request bodies, cookies, credentials and excerpts. Scoring events include role fit, lexical relevance, risk and date signals. Look for found, rejected, skipped, previewed, scored, selected, demoted and returned events. The final returned sequence reflects duplicate demotion. Inspection records warning codes, first slice and cache status. Open records the selected slice and estimated tokens.

## Verification

All 15 existing tests and 12 new tests passed, including scenarios for every challenge. Type checking, local runner checks with the guide and Wikipedia, and the Edge test at 390 and 1280 pixels passed. Fixtures use alternate content and synthetic values. These tests do not predict a practice score. No scored run was started during this review.
