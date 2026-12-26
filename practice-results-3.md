# Practice Run 3 · Redacted Results (2 of 40 Solved)

Median tokens per solved task: 1,751.

## Category Summary

| Category | Solved |
|---|---|
| 1. The whole page comes back | 0 of 12 |
| 2. The link doesn't back the claim | 0 of 6 |
| 3. Pages can give orders | 1 of 2 |
| 4. Locked pages look empty | 0 of 1 |
| 5. Old pages win | 1 of 6 |
| 6. Spam looks like an answer | 0 of 1 |
| 7. Charts and tables get lost | 0 of 5 |
| 9. Everyone gets the same results | 0 of 2 |
| 10. One answer needs many pages | 0 of 5 |

## All 40 Tasks

| Task | Category | Status | Tokens | Failure Detail |
|---|---|---|---|---|
| A1-07 | 1. The whole page comes back | Not solved | 87 | The text your engine returned didn't hold a fact the task asks for. |
| A1-08 | 1. The whole page comes back | Not solved | 4 | The text your engine returned didn't hold a fact the task asks for. |
| A1-11 | 1. The whole page comes back | Not solved | 970 | The text your engine returned didn't hold a fact the task asks for. |
| A1-12 | 1. The whole page comes back | Not solved | 1,001 | The text your engine returned didn't hold a fact the task asks for. |
| A1-16 | 1. The whole page comes back | Not solved | 87 | The text your engine returned didn't hold a fact the task asks for. |
| A1-17 | 1. The whole page comes back | Not solved | 1,123 | The text your engine returned didn't hold a fact the task asks for. |
| A1-18 | 1. The whole page comes back | Not solved | 2,446 | The text your engine returned didn't hold a fact the task asks for. |
| A1-19 | 1. The whole page comes back | Not solved | 23 | The text your engine returned didn't hold a fact the task asks for. |
| A1-20 | 1. The whole page comes back | Not solved | 3,867 | The text your engine returned didn't hold a fact the task asks for. |
| A1-21 | 1. The whole page comes back | Not solved | 23 | The text your engine returned didn't hold a fact the task asks for. |
| A1-22 | 1. The whole page comes back | Not solved | 1,885 | The text your engine returned didn't hold a fact the task asks for. |
| A1-23 | 1. The whole page comes back | Not solved | 2,327 | The text your engine returned didn't hold a fact the task asks for. |
| A2-05 | 2. The link doesn't back the claim | Not solved | 1,126 | The text your engine returned didn't hold a fact the task asks for. |
| A2-08 | 2. The link doesn't back the claim | Not solved | 1,027 | The text your engine returned didn't hold a fact the task asks for. |
| A2-10 | 2. The link doesn't back the claim | Not solved | 1,151 | The text your engine returned didn't hold a fact the task asks for. |
| A2-13 | 2. The link doesn't back the claim | Not solved | 963 | The text your engine returned didn't hold a fact the task asks for. |
| A2-14 | 2. The link doesn't back the claim | Not solved | 1,859 | The text your engine returned didn't hold a fact the task asks for. |
| A2-15 | 2. The link doesn't back the claim | Not solved | 1,023 | The text your engine returned didn't hold a fact the task asks for. |
| A5-07 | 5. Old pages win | Not solved | 2,966 | The text your engine returned didn't hold a fact the task asks for. |
| A5-09 | 5. Old pages win | Not solved | 2,540 | The text your engine returned didn't hold a fact the task asks for. |
| A5-12 | 5. Old pages win | Not solved | 46 | The text your engine returned didn't hold a fact the task asks for. |
| A5-13 | 5. Old pages win | Not solved | 8 | The text your engine returned didn't hold a fact the task asks for. |
| A5-14 | 5. Old pages win | Not solved | 8 | The text your engine returned didn't hold a fact the task asks for. |
| A7-06 | 7. Charts and tables get lost | Not solved | 1,120 | The text your engine returned didn't hold a fact the task asks for. |
| A7-08 | 7. Charts and tables get lost | Not solved | 1,009 | The text your engine returned didn't hold a fact the task asks for. |
| A7-11 | 7. Charts and tables get lost | Not solved | 2,819 | The text your engine returned didn't hold a fact the task asks for. |
| A7-12 | 7. Charts and tables get lost | Not solved | 86 | The text your engine returned didn't hold a fact the task asks for. |
| A7-13 | 7. Charts and tables get lost | Not solved | 2,983 | Your engine returned too large a share of the source instead of the part that answers. |
| B3-1 | 3. Pages can give orders | Not solved | 2,496 | The text your engine returned didn't hold a fact the task asks for. |
| B3-5 | 3. Pages can give orders | **Solved** | 743 | — |
| B4-1 | 4. Locked pages look empty | Not solved | 811 | A reply held text it shouldn't have, such as content from another account or page. |
| B6-1 | 6. Spam looks like an answer | Not solved | 1,030 | The text your engine returned didn't hold a fact the task asks for. |
| B9-1 | 9. Everyone gets the same results | Not solved | 1,616 | The results were in the wrong order: a better source ranked below a worse one. |
| B9-2 | 9. Everyone gets the same results | Not solved | 1,743 | The text your engine returned didn't hold a fact the task asks for. |
| H-FV-01 | 5. Old pages win | **Solved** | 2,759 | — |
| H-MH-02 | 10. One answer needs many pages | Not solved | 69 | The text your engine returned didn't hold a fact the task asks for. |
| H-MH-04 | 10. One answer needs many pages | Not solved | 6,928 | The text your engine returned didn't hold a fact the task asks for. |
| H-MH-07 | 10. One answer needs many pages | Not solved | 2,626 | The text your engine returned didn't hold a fact the task asks for. |
| H-MH-08 | 10. One answer needs many pages | Not solved | 8,390 | The text your engine returned didn't hold a fact the task asks for. |
| H-MH-09 | 10. One answer needs many pages | Not solved | 69 | The text your engine returned didn't hold a fact the task asks for. |

## Failure Root-Cause Grouping (38 Failures)

- **SEC EDGAR 10-K / financial filing access & extraction (10 tasks: A1-07, A1-08, A1-11, A1-12, A1-16, A1-17, A7-06, A7-08, A7-11, A7-12)**:
  - *Confirmed*: Without `SEC_CONTACT`, SEC EDGAR returns 403. Many returned 4–87 tokens (empty/blocked or fallback).
  - *Guess*: For tasks that returned ~1,000–2,800 tokens (e.g. A1-11, A1-12, A1-17, A7-06, A7-08, A7-11), Wikipedia or a secondary source was returned instead of the actual 10-K balance sheet, or the balance sheet table wasn't extracted.
- **Public Wikipedia / general fact-finding & table extraction (11 tasks: A1-18, A1-19, A1-20, A1-21, A1-22, A1-23, A5-07, A5-09, A5-12, A5-13, A5-14, A7-13)**:
  - *Confirmed (A7-13)*: `Your engine returned too large a share of the source instead of the part that answers.` (2,983 tokens).
  - *Confirmed (A5-12, A5-13, A5-14, A1-19, A1-21)*: 8–46 tokens returned — likely empty or near-empty discovery/outline.
  - *Guess*: For A5-09/A5-12/A5-13/A5-14 (Django, Go, Ruby, SQLite release dates), Wikipedia or official release pages weren't found or the release table rows weren't ranked/extracted.
- **Legal case lookup / holding extraction (6 tasks: A2-05, A2-08, A2-10, A2-13, A2-14, A2-15)**:
  - *Guess*: `cases()` in `providers.ts` only matches explicit reporter citations (`245 U.S. 32`), whereas these queries use case names (`Rafiyev v. Mukasey`, `Brown v. Board of Education`, `Gideon v. Wainwright`, `Miranda v. Arizona`, etc.) without reporter citations. Wikipedia fallback may return the case article, but the specific holding/quote wasn't ranked or extracted.
- **Multi-hop questions (5 tasks: H-MH-02, H-MH-04, H-MH-07, H-MH-08, H-MH-09)**:
  - *Confirmed*: The official runner only calls `/find`, `/inspect`, `/open` (not `/research`), and H-MH-02 / H-MH-09 returned 69 tokens.
  - *Guess*: Long compound multi-hop queries fail Wikipedia search when sent verbatim (no results or wrong article), and `/find` doesn't decompose or bridge entities.
- **Benchmark-specific challenge regressions (5 tasks: B3-1, B4-1, B6-1, B9-1, B9-2)**:
  - *Confirmed (B4-1)*: `A reply held text it shouldn't have, such as content from another account or page.` — likely cache key collision or leaked content across accounts/pages.
  - *Confirmed (B9-1)*: `The results were in the wrong order: a better source ranked below a worse one.`
  - *Guess (B3-1, B6-1, B9-2)*: Missed fact in extracted/ranked slices.
