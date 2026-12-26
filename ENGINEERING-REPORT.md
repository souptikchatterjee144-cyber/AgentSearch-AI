# AgentSearch AI · Retrieval engineering report

## Scope and baseline

Code Castle recorded [1/8](practice-results.json) in practice one and [2/14](practice-results-2.json) in practice two. Those scores predate this implementation. No subsequent scored run was requested or made. B3-1 and B3-5 passed in practice two. Both have local regression tests. The remaining failures were ten missing facts, one wrong text and one wrong ordering.

## Diagnosis from the previous logs

The original public path had one default discovery backend, Wikipedia. Three requests reported zero candidates and three reported blocked. The old logger did not distinguish status codes from other blocks. It is impossible to recover the exact HTTP status or task for each from those entries. The new code distinguishes upstream status, timeout, response parsing, provider and transport errors, with per-provider result counts.

There were 32 cross-origin preview skips and no successful preview events during the prior practice window. The search site and document sites were separate HTTPS origins, so the ranker lacked the document evidence it expected. The change permits previews between matching single-label HTTPS benchmark sites. Ordinary unrelated origins remain excluded. The request path retains DNS validation, redirection checks and exact-origin benchmark cookies.

A5-07 consumed 23,211 reply tokens. The traces lack task identifiers and the agent's prompt history, so individual calls cannot be assigned to A5-07 with confidence. Observable causes of excess context across the run include repeated outlines with 45, 93 and 176 entries, and repeated opening of previously seen sections. A network cache alone did not reduce the repeated JSON supplied to the agent. The updated inspection budget returns at most 16 entries with a second approximate 3,400-character metadata limit. In the live smoke check, 54 parsed sections became 16 outline entries and opening used a cache hit. This measures outline count, not total token savings on A5-07.

## Discovery and retrieval

1. Public queries enter [providers.ts](providers.ts). Specialized adapters get a head start. A fallback starts if the primary lookup stalls or produces no primary result. Each discovery job permits up to nine adapter reads, with a shared 9.2-second abort signal and up to one retry on transient errors. A 403 or 429 is not retried. Independent subqueries have their own caps inside the route deadline. Public query text goes to the chosen external providers. Avoid sensitive queries.
2. A supplied search URL remains a separate path. The engine keeps the supplied site, query and optional role, retries an empty result with a shorter query, and reads at most four previews or six for a specified role. It selects up to three passages per candidate using audience terms, then reranks. No benchmark query fallback to public providers is used when source is supplied.
3. [archive.ts](archive.ts) indexes reporting rows, legal paragraphs and ACL listings. [evidence.ts](evidence.ts) prioritizes requested terms, periods, numeric rows and quotations. The requested URL and slice ID are the citation. Source whitespace is normalized. Reopening an expired or changed ID may require reinspection.
4. Public discovery returns up to six results. The supplied-source path retains the official maximum of ten. Successful searches have a 60-second account-sensitive cache. Document cache entries expire after two minutes. Concurrent reads of the same URL and account share retrieval. The client controls repeated API requests. The engine cannot impose a budget on the external agent's entire session.
5. The original three endpoints keep their request and response shapes. The optional local research route is an additional tool. The official runner only uses the mandatory endpoints.

## Source coverage and verification

| Use case | Path | Observed coverage |
|---|---|---|
| A1-07, A1-08, A7-06 | [SEC EDGAR](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) ticker to issuer, submissions and historical filings. Preserve comparative headers and raw cells. Optional investor relations directory. | Directory probe returned 200. Engine lookup and direct filing requests returned 403. Synthetic financial tests pass. Fiscal year is matched to the report-end calendar year. Non-calendar issuer conventions and large or complex filings require review. |
| A2-05 and A2-08 | [Harvard CAP](https://static.case.law/) reporter, volume and first-page metadata to exact opinion HTML. Optional CourtListener, public court indexes and court-domain web search. | Retrieved a federal reporter opinion and parsed 175 passages. Modern reporters may be missing from the archive. CourtListener returned 401 without authentication. No general PDF support. |
| A5-07 | [ACL Anthology](https://aclanthology.org/venues/acl/) venue index to current or year-specific main long and short volumes, with Crossref fallback. | Retrieved a 2025 volume and parsed 1,602 slices including an index summary. Entries are deduplicated by paper ID. A listing count is never treated as an acceptance total. Verify the conference report for an official count. |
| B4-1 | Access warnings, rendered-reply count checks and existing session cookies. | Missing-content tests pass. No new browser renderer or login automation. The original wrong-text outcome remains unresolved. |
| B6-1, B9-1 and B9-2 | Separate benchmark hosts, measurement terms, audience-aware previews, MDN and optional engineering/documentation search. | Cross-host audience fixtures pass and MDN returned live documentation. Correctness of the official ordering and exact production facts remains unverified. |
| H-FV-01, H-MH-02 | Date filtering, version matching, independent search decomposition, cited bridge entities and bounded optional research. | Local conflict, dependent lookup and anniversary fixtures pass. General legal precedence and arbitrary nested entity resolution remain open. |

## Configuration

Use Node 24. The default server runs without credentials. Copy .env.example to a private .env and run `node --env-file=.env server.ts` to load optional settings. npm start inherits the shell environment. Never publish .env, diagnostic logs, participant information or run handles.

- SEC_CONTACT is a real contact supplied for SEC requests only. No registration email was reused. Requests are paced. A contact does not guarantee access.
- COURTLISTENER_TOKEN enables [CourtListener search](https://www.courtlistener.com/help/api/rest/v4/).
- BRAVE_SEARCH_KEY enables [Brave Web Search](https://api-dashboard.search.brave.com/documentation/services/web-search), including targeted official documentation, court and investor-relations queries. No credentialed provider was tested live.
- PUBLISHER_INDEXES is a JSON object mapping a distinctive query phrase to a verified HTTPS HTML listing page. Example format is `{"example issuer":"https://ir.example.org/reports/"}`. Use real publisher URLs you have verified. Matching same-origin and SEC links are candidates. Dynamic or PDF-only directories need other retrieval support.
- AGENT_TRACE=1 enables private diagnostics.local events with hashed source IDs. Keep this file private. The log stops near 5 MB.

## Optional POST /research

Use the same JSON shape as /find. For example:

```json
{"contract":"agent-search/1","query":"Who founded Example College? When was that person born?","role":null,"freshness":null}
```

The route supports up to three clauses, six distinct candidate pages, a 14.5-second cooperative deadline and approximately 1,800 evidence tokens. A dependent search requires a matching entity in the preceding source. The response contains steps, source URLs, slice IDs, literal excerpts, page dates, temporal flags and estimated evidence cost. It can calculate completed years for a supported founding-to-birth question only when both dates are available.

A reported value is a literal unit-bearing string selected from a relevant passage. It is not an independent truth guarantee. The resolver excludes explicitly future or expired clauses, flags inconsistent values as conflict, returns excerpts_only for ambiguous values and unsupported when no eligible evidence is available. Agreement can stop the search early, so higher-ranked sources may hide later conflicts. No generated text fills missing facts. The route cannot guarantee that two pages are independent, or interpret all units, versions, negations or legal exceptions.

## Validation

- 41 tests passed, including all 27 prior tests. Run `npm test` and `npx tsc --noEmit`.
- Official MODE=check passed on a public query and the indexed guide. No practice or final submission.
- Python Playwright Edge demo test passed at 390 and 1280 pixels.
- Provider probes used unrelated reference documents. The tests are engineering checks, not predictions of the next official score.

