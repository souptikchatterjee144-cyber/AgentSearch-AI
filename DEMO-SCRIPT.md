# AgentSearch AI · Demo Video Script (< 3 Minutes)

**Target length**: ~2 minutes 30 seconds  
**Setup**: Local server running (`node --env-file=.env server.ts`) on `http://127.0.0.1:8787`.

---

## 0:00 – 0:25 · Intro & Problem
- **Visual**: Show `http://127.0.0.1:8787` in the browser.
- **Voiceover**: "Hi, we're Team Code Castle presenting AgentSearch AI for Hack the Flame 2.0. When AI agents search the web, they usually pull entire pages into their context window—wasting thousands of tokens and risking prompt injection. AgentSearch AI solves this with three endpoints: FIND, INSPECT, and OPEN."

## 0:25 – 1:05 · Step 1: FIND
- **Visual**: Type `solar eclipse` in the UI search box (with optional role/freshness) and click Search.
- **Voiceover**: "First, `/find` discovers and ranks candidate sources—here from Wikipedia and public providers—scoring them by term coverage, role fit, freshness, and trust heuristics, without downloading full page bodies into the model."

## 1:05 – 1:45 · Step 2: INSPECT
- **Visual**: Click a top result to trigger `/inspect`. Show the returned outline of slices (sections and tables) with token estimates and warnings.
- **Voiceover**: "Next, `/inspect` fetches the page once, strips scripts, groups content by headings, and chunks large tables with their headers intact. Instead of sending the whole page, it returns a compact outline of slice IDs and token counts."

## 1:45 – 2:20 · Step 3: OPEN & Token Savings
- **Visual**: Click one slice in the outline to trigger `/open`. Highlight the extracted excerpt, source URL citation, and estimated token reduction.
- **Voiceover**: "Finally, `/open` retrieves only the exact slice the agent needs, paired with its source URL and date. On SEC 10-K filings, we also parse `FilingSummary.xml` to open individual balance-sheet fragments instead of multi-megabyte filings."

## 2:20 – 2:40 · Closing
- **Visual**: Show `npm test` (52/52 passing) and `MODE=check` passing in the terminal.
- **Voiceover**: "AgentSearch AI is built in TypeScript with Node 24, passes 52 local tests and the official `MODE=check` smoke test. Thank you!"
