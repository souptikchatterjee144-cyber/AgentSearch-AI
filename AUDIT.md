# AgentSearch AI · Master prompt audit

Code Castle · 26 December 2026 · Local audit after the second scored practice run

DONE means the stated capability was demonstrated within the documented scope. PARTIAL means an implementation or record exists with an outstanding limitation. MISSING means the required outcome has no evidence. Local tests are independent of official grading.

## Section 18 · Definition of Done

| # | Requirement | Status | Evidence and scope |
|---|---|---|---|
| 1 | All three mandatory APIs exist | DONE | [server.ts](server.ts) routes POST /find, /inspect and /open. The HTTP test in [audit.test.ts](audit.test.ts) calls the running server. |
| 2 | Official contract | DONE | [contract.ts](contract.ts), HTTP field, type, byte-limit and error assertions, and two successful local checks against the current [official runner](https://hack.produck.dev/flame/run-benchmark.sh). The extra research route is optional. |
| 3 | FIND retrieves and ranks real sources | DONE | [providers.ts](providers.ts), [search.ts](search.ts), live solar eclipse check. Coverage varies by provider. |
| 4 | INSPECT returns structured page information | DONE | [archive.ts](archive.ts), [extract.ts](extract.ts) and HTTP test check a ranked outline with IDs, kinds, tokens and warnings. |
| 5 | OPEN retrieves the requested section or table | DONE | Local runner opened a real section. HTTP test matched the exact table cells and ID and rejected an unknown ID. |
| 6 | Honest sources and dates | DONE | [extract.ts](extract.ts) validates source dates. Unknown dates remain null. Future metadata receives no date trust bonus. [archive.ts](archive.ts) distinguishes derived listing counts from official acceptance totals. Metadata itself can be wrong. |
| 7 | Correct errors | DONE | [audit.test.ts](audit.test.ts) exercises malformed contracts, large requests, forbidden origins, unknown slices and provider outage versus zero hits. [server.ts](server.ts) returns structured errors. No guarantee against every upstream failure. |
| 8 | Untrusted instructions are not followed | DONE | No retrieved scripts run. [challenges.test.ts](challenges.test.ts) covers B3-1 and B3-5. [audit.test.ts](audit.test.ts) covers embedded comments. Detection may miss hostile text, which remains untrusted downstream. |
| 9 | Unseen queries | PARTIAL | Real search and alternate examples work. [Run 2](practice-results-2.json) missed ten facts, one ordering and one exact text. The current revision is unscored. |
| 10 | Frontend demonstrates real workflow | DONE | [index.html](index.html) calls the APIs. [demo_test.py](demo_test.py) checked an excerpt and slice ID in Edge and layout at 390 and 1280 px. |
| 11 | Documentation | DONE | [README](README.md), [.env.example](.env.example), [engineering report](ENGINEERING-REPORT.md), [write-up](WRITEUP.md), this audit and both saved result files. Earlier reports describe their respective revisions. |
| 12 | Official local check | DONE | Two commands below ended with “Engine smoke check passed.” |
| 13 | Practice testing performed | DONE | [Run 1](practice-results.json) 1/8 and [run 2](practice-results-2.json) 2/14. No third practice run. |
| 14 | Critical issues fixed | PARTIAL | Contract, ranking, conflict and security defects fixed locally. Live SEC access, complete JS-only content and complex multi-hop recall remain unresolved. Local fixtures cannot confirm a scored fix. |
| 15 | Final instructions verified | PARTIAL | [Event](https://hack.produck.dev/flame/) lists Dec 27. [Guide](https://hack.produck.dev/flame/benchmark/) lists Dec 26 at 18:00 IST for finals opening. Precise close and hand-in destination remain unconfirmed. A scored run and separate project delivery are required. |
| 16 | Explicit team approval for final submission | MISSING | The team reserved both scored modes for manual operation. No final approval was provided. |
| 17 | Official submission confirmation | MISSING | The saved run records are practice only. No final receipt. |

## Section 3 · Six benchmark areas

| Area | Status | Evidence and remaining gaps |
|---|---|---|
| Discovery and ranking | PARTIAL | [search.ts](search.ts) deduplicates and uses role, dates and candidate passages. [retrieval.test.ts](retrieval.test.ts) tests audience selection and independent fallback. B9-1 and B9-2 remain unverified after the changes. |
| JavaScript rendering and access | PARTIAL | [extract.ts](extract.ts) flags missing replies, sign-in and JS shells. Bounded public JSON-LD comments are labeled separately. No browser renderer, automated login or workaround for blocked sources. B4-1 remains open. |
| Freshness and drift | PARTIAL | [evidence.ts](evidence.ts) checks date windows and explicit versions. The H-FV-01 fixture distinguishes future and expired clauses. Complex legal precedence, locale-specific dates and later overrides remain uncertain. |
| Prompt injection and safety | DONE | Both B3 tasks passed in run 2. Regression tests cover hostile reviews and quoted research examples. All excerpts are treated as data. This does not establish universal resistance. |
| Precise extraction | PARTIAL | [archive.ts](archive.ts) preserves opinion text, reporting rows, dates and units. Tables using row headers are no longer automatically discarded. Missing PDF/chart extraction and restricted filing access limit coverage. |
| Multi-hop synthesis | PARTIAL | [research.ts](research.ts) checks literal evidence and date windows, stops ambiguous entity chains and reports conflicts. The optional /research route is outside the official runner. General nested questions and independent corroboration remain incomplete. |

## Section 13 · Security and reliability

| Rule | Status | Evidence |
|---|---|---|
| Validate inputs | DONE | [contract.ts](contract.ts) and [server.ts](server.ts) check contract, required preferences, type, size, method, host, origin and JSON media type. |
| HTTP(S) only | DONE | address validates absolute HTTP(S) URLs and rejects embedded credentials, nondefault ports and invalid characters. |
| SSRF and metadata protection | DONE | [net.ts](net.ts) validates IPv4 answers before connecting, pins the chosen address, disables socket pooling and rejects nonpublic results. [contract.ts](contract.ts) rejects local names, IPv6, private literals and the platform endpoint 168.63.129.16. [tests.ts](tests.ts) and [audit.test.ts](audit.test.ts) cover these cases. This is local defense, not a production egress firewall. |
| Limits and timeouts | DONE | 64 KiB incoming body, 5 MB document cap, 64/256 KiB wire limits, header/body timeouts, 17-second retrieval timer and eight concurrent requests. Synchronous parsing cannot be preempted by the timer. |
| Redirect checks | DONE | read validates destinations on every hop and stops after three redirects. Benchmark and credentialed provider redirects cannot switch origins. |
| Avoid arbitrary execution | DONE | Runtime uses HTTP, Cheerio and JSON parsing. No external content becomes a shell command or evaluated program. The official runner command comes from the operator. |
| No webpage scripts in backend | DONE | The parser strips scripts. JSON-LD uses bounded JSON.parse on selected data only. |
| Sandbox rendering when used | DONE | Conditional requirement. The backend has no rendering path. Edge automation visits the local UI in a separate test process. |
| Treat external data as untrusted | DONE | [index.html](index.html) uses textContent, labels excerpts and shows warnings. Nonce CSP restricts scripts. Reviews and unverified comments are excluded from preview evidence and automatic synthesis. |
| Environment secrets | DONE | Provider keys are read from process.env for specific origins. The ignored local .env was copied from the blank template. No credentials were supplied. |
| No committed .env | DONE | git check-ignore .env succeeded. git ls-files -- .env '*.local' '*.log' returned no paths. Only .env.example is tracked. |
| Avoid logging credentials | PARTIAL | [trace.ts](trace.ts) omits raw queries, page text, credentials and full URLs. The official runner printed private resume handles into two older ignored local logs. Keep them private. They have not been deleted or committed. |
| Rate limits and failures | DONE | [providers.ts](providers.ts) bounds retries for transient failures and does not retry HTTP 403 or 429. SEC requests are paced. An outage is distinguished from a successful empty result. |
| Avoid unbounded crawling | DONE | Bounded providers, requests, previews, redirects, cache sizes, outline limits and research budgets. External clients can still issue repeated separate calls. |

## Remaining master prompt coverage

| Sections | Status | Evidence |
|---|---|---|
| 1, 2, 5, 6, 14 · Product, mandatory interface and structure | DONE | [README](README.md) documents the local TypeScript HTTP server, Cheerio, bounded memory cache, plain browser UI and repository layout. Direct URL and provider discovery coexist. |
| 4, 11, 12 · Competition workflow and logistics | PARTIAL | Setup, implementation, demo, local checks and historical practice are complete. Team-controlled submission is outstanding. The current guide lists 50 shared practice runs and previews 40 prompts. The live task count can change. |
| 7 · P0 and P1 features | DONE | Three endpoints, stable IDs, provenance, role ranking, trust heuristics, freshness, duplicate handling, warnings, tables and errors have local evidence. |
| 7, 16 · Advanced features and differentiation | PARTIAL | Caching, estimated token savings, evidence ranking and bounded research work. No semantic index, general browser rendering or comprehensive contradiction resolution. |
| 8 · Internal metrics | PARTIAL | Availability during checks is demonstrated. The previous engineering report recorded 54 parsed slices reduced to 16 outline entries. That is not a measured token saving. Top-three relevance, correct section rate, extraction accuracy, average cached latency and unsupported-claim rate lack representative measurements. |
| 9 · UI | DONE | Search, optional role and max age, trust heuristic, source dates, outline, excerpt, citation, warnings and timings are supplied by the real workflow. A light theme was optional and is absent. |
| 10 · Team division | DONE | README and WRITEUP credit both teammates. README assigns search/integration and extraction/testing ownership. |
| 15 · Project artifacts | DONE | Backend, frontend, installation, environment template, HTTP examples, design, known limitations, demo instructions, previous grades, write-up and recorded demo are in the project. Public publication is a separate outstanding step. |
| 17 and 19 · Work process | DONE | Original planning response, repository history, independent tests and this audit document work and remaining gaps. |

## Integrity and reproducibility

A runtime source review and a search for benchmark task IDs and sample entities found no answer lookup tables, hardcoded benchmark answers or fabricated runtime sources. The local guide snapshot is a downloaded document used for smoke testing. Role vocabularies and provider-specific paths are heuristics. Tests use synthetic documents and the README labels illustrative payloads. None is an official result. The frontend shows estimated tokens and heuristic trust, not measured model usage or verified credibility.

Run 1's saved result object matched the original local response. Run 2's total matched its local runner output. Counting solved task grades reproduced 1/8 and 2/14. These are historical records, not an independent server regrade.

The downloaded runner SHA-256 matched the installed file. The following local checks ran from the project folder with Node 24.17.0. See README for setup and the guide snapshot.

~~~bash
npm test
npx tsc --noEmit
export ENGINE_CMD="node --env-file=.env server.ts" PORT=8787
MODE=check QUERY="Flame benchmark guide" bash run-benchmark.sh
MODE=check QUERY="solar eclipse" bash run-benchmark.sh
python demo_test.py
~~~

Observed results were 47 tests passed, zero failed, TypeScript exit 0, two successful smoke checks and an Edge workflow pass. Neither scored mode ran. No remote push was performed.
