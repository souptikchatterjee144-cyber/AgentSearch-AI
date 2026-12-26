# AgentSearch AI

Built by **Code Castle** — Souptik Chatterjee (team leader) and Rahul Biswas (team member).

Search results alone leave an agent with the cost of reading whole pages. Our engine gives it a ranked source list, a compact map of each page and an address for each piece of evidence. The agent can keep the URL and slice ID alongside its answer.

Discovery weighs query and role matches against date metadata and visible source signals. Inspection separates tables from prose, flags suspicious instructions and sorts sections by relevance. Opening a slice returns source text with warnings. A short-lived cache lets the agent reuse the inspected document.

We used Produck’s Flame benchmark guide and standalone runner to implement and check the three endpoints. During a live demo, we found that a language selector outranked article content. We narrowed extraction to the article body and added a regression test. The local runner passed with both an indexed document and a live search.

Code Castle solved 1 of 8 tasks on the first practice run and 2 of 14 on the second. Both safety challenges passed on the second run. The larger task set also revealed gaps in financial filings, legal opinions and multi-source evidence.

We subsequently added specialized discovery, ranked outline budgets and explicit handling of conflicting evidence. The latest changes have passed local checks. They have no official practice score yet.
