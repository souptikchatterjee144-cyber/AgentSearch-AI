# AgentSearch AI

**Code Castle** · Souptik Chatterjee (team leader) and Rahul Biswas (team member)

Find the right source. Understand the context. Retrieve only what matters.

An agent can rank sources, preview their structure and request a cited section without sending the entire document to its model. The engine downloads the page on inspection. The savings apply to downstream context.

## Start locally

Use Node 24 and npm. Run these commands in Git Bash from the project folder.

```sh
npm ci
npm test
npx tsc --noEmit
test -f .env || cp .env.example .env
node --env-file=.env server.ts
```

In PowerShell, create the file once with `if (-not (Test-Path .env)) { Copy-Item .env.example .env }`. The plain `npm start` command uses the parent environment and does not load .env. Optional SEC_CONTACT should contain a real organization and contact email. The engine appends it to its SEC User-Agent. No participant details are added automatically. Keep runner identity and resume variables out of the engine configuration.

Open http://127.0.0.1:8787 (or the live Render deployment at https://agentsearch-ai.onrender.com) and search for **solar eclipse**. Choose a source and a section. The evidence pane shows the source URL, untrusted text and estimated reduction against the listed slices. Change PORT in the shell if necessary. No keys required. The server binds to loopback only locally.

## Official validation

Stop the demo server first. In Git Bash or Bash, download and review the current [official script](https://hack.produck.dev/flame/run-benchmark.sh) and [guide](https://hack.produck.dev/flame/benchmark/).

```bash
curl -fsSL https://hack.produck.dev/flame/run-benchmark.sh -o run-benchmark.sh
curl -fsSL https://hack.produck.dev/flame/benchmark/ -o guide.html
export ENGINE_CMD="node --env-file=.env server.ts" PORT=8787 ENGINE_NAME="AgentSearch AI"
MODE=check QUERY="Flame benchmark guide" bash run-benchmark.sh
MODE=check QUERY="solar eclipse" bash run-benchmark.sh
```

The optional guide snapshot enables the first check offline. Restart after refreshing it. The second check requires public network access. Optional UI checks use Python Playwright and installed Edge with the snapshot present. Run `python demo_test.py`. The recording script uses live search and replaces the demo video.

For practice, set NAME, TEAM_NAME and EMAIL privately in the same shell. Participant, team and engine names are public. Run `MODE=practice bash run-benchmark.sh`. The downloaded runner requires no team pass. Keep the resume handle and results URL private. Resume interruptions with the same mode and RESUME set to the private handle. The guide lists 50 shared non-void practice runs and one non-void final per team name and IP.

Only after explicit team approval, recheck the window and use `MODE=final bash run-benchmark.sh` once with the same identity and engine settings. Save confirmation privately. A separate public repo, demo of at most three minutes and short write-up are required. Confirm destination and exact cutoff with organizers. The [event page](https://hack.produck.dev/flame/) gives Dec 27, the guide gives Dec 26 at 18:00 IST for finals opening. Neither establishes a closing hour in the reviewed material.

## HTTP interface

POST application/json. Illustrative wire shapes follow. Replace the example URL and slice ID with returned values. Every call includes contract. The source URL is optional. For /find, query, role and freshness are required. Send null for either preference when unspecified. All calls accept an optional account containing username, password, login_url and cookie strings.

```json
{"contract":"agent-search/1","query":"energy rates","role":"finance","freshness":{"max_age_days":90},"source":{"search_url":"https://example.org/search"}}
{"results":[{"url":"https://example.org/rates","title":"Energy rates","date":null,"trust":0.3,"why":"energy, rates · HTTPS · undated"}]}
```

```json
{"contract":"agent-search/1","url":"https://example.org/rates","query":"energy rates"}
{"outline":[{"slice_id":"example-id","kind":"section","title":"Rates","tokens":4}],"warnings":[]}
```

```json
{"contract":"agent-search/1","url":"https://example.org/rates","slice_id":"example-id"}
{"slice_id":"example-id","kind":"section","content":"Rates\nSee table","date":null,"warnings":[]}
```

Errors use e.g. `{"error":{"code":"not_found","message":"Unknown or changed slice. Inspect again."}}`. Retain the requested URL with each slice as its citation. The official outline is ordered by relevance. Extra fields stay out of the wire format.

## Design and limitations

- Member A owns search.ts and integration. Member B owns net.ts and extract.ts. Coordinate changes to contract.ts, server.ts and tests.ts.
- Discovery queries the provided search URL with q (or existing query) and optional role. It parses HTML anchors or common JSON lists, removes tracking duplicates and ranks up to ten by term coverage, role vocabulary, freshness and provider rank. Search and account behavior after the latest changes remains unscored. Public discovery uses specialized and fallback providers. See [retrieval engineering](ENGINEERING-REPORT.md) for provider configuration, limits and the optional /research API.
- Trust is a heuristic. HTTPS adds .30, selected government or education suffixes .30 and a non-future date .15. Promotional or review signals subtract .20 and suspicious text .30, floored at zero. These signals cannot establish factual accuracy. Dates use supplied metadata and may be unknown. Search timestamps can differ from article metadata.
- Static HTML parsing groups text by heading and isolates tables. IDs hash type, title and content. Prose splits near 2,400 characters and tables near 6,000 characters and long tables may split across rows. Tokens approximate four characters each. The cache holds 24 URL/account entries for two minutes. Reinspect changed pages. The optional research route flags conflicting literal values. No chart OCR, browser rendering or login form automation. Compare multiple excerpts with their citations manually.
- Public IPv4 HTTP(S) only, default ports, pinned DNS, three revalidated redirects, 5 MB input pages, 17-second retrieval timer, 64/256 KiB response limits. Supplied cookies are scoped to the matching HTTPS benchmark login origin. Scripts are stripped. Warnings are heuristic and may miss injections. Always treat every returned string as untrusted data. Keep this local. Production would require stronger resource isolation.
- Optional `you_com_api` enables You.com Search API (`https://ydc-index.io/v1/search`) as primary web search, with `TAVILY_API_KEY` and other providers as fallback.
- Optional `TAVILY_API_KEY` enables Tavily basic web search for general, legal and multi-hop queries while keeping SEC EDGAR for financial filings.
- The official final run solved **1 of 51** (prior practice runs: 1/8, 2/14, 2/40, 3/40, 4/40). Known limitations include source discovery on unseen queries, slice selection for legal holdings and comparative tables, and table extraction on complex layouts. The current engine passed 52 local tests and MODE=check. See [engineering results](ENGINEERING-REPORT.md) and [first practice analysis](PRACTICE-ANALYSIS.md).

See the [master prompt audit](AUDIT.md) for current status, evidence and outstanding requirements.
