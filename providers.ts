import { load } from "cheerio";
import { address, fail, type Input } from "./contract.ts";
import { read } from "./net.ts";
import { clean, dateOf, words, match } from "./extract.ts";
import { silent, type Trace } from "./trace.ts";

export type Hit = {
  url: string;
  title: string;
  text: string;
  date: string | null;
  preview?: string;
  partial?: boolean;
  provider?: string;
  primary?: boolean;
};
type Get = (url: string) => Promise<string>;
export type Provider = { name: string; lookup: (get: Get) => Promise<Hit[]> };
function result(
  url: string,
  title: string,
  text = "",
  date?: string,
  primary = false,
): Hit {
  return {
    url: address(url).href,
    title: clean(title).slice(0, 200),
    text: clean(text).slice(0, 1200),
    date: dateOf(date),
    primary,
  };
}
export function domain(q: string) {
  if (citation.test(q) || /\b[A-Z][A-Za-z0-9.'-]+\s+v\.\s+[A-Z]/.test(q))
    return "legal";
  if (
    /\b(10[- ‐‑–]?[kq]|edgar|annual report|financial statements?|balance sheet|fiscal year|filings?|fy\s*(?:19|20)\d\d)\b/i.test(
      q,
    )
  )
    return "financial";
  if (
    /\b(vs?\.|plaintiff|defendant|court|opinion|judgment|appellate|F\.\s?\d+d)\s/i.test(
      q + " ",
    )
  )
    return "legal";
  if (
    /\b(acl|anthology|conference|proceedings|papers?|journal|doi|research)\b/i.test(
      q,
    )
  )
    return "academic";
  if (
    /\b(api|docs|documentation|runtime|cloud|developer|javascript|css|http|sdk|workers|python|typescript|github|library)\b/i.test(
      q,
    )
  )
    return "technical";
  return "general";
}
const encode = encodeURIComponent;
const ticker = "https://www.sec.gov/files/company_tickers.json";
// Share the same public directory across parallel issuer queries. Never
// cache credentials or arbitrary search URLs here.
let directory: { expires: number; data: Promise<string> } | undefined;
function publicDirectory() {
  if (directory && directory.expires > Date.now()) return directory.data;
  const data = read(ticker, {} as Input, AbortSignal.timeout(5000)).catch(
    (e) => {
      if (directory?.data === data) {
        if (["HTTP 403", "HTTP 429"].includes(failure(e)))
          directory.expires = Date.now() + 30000;
        else directory = undefined;
      }
      throw e;
    },
  );
  directory = { data, expires: Date.now() + 300000 };
  return data;
}
export async function filings(q: string, get: Get) {
  const companies = Object.values(JSON.parse(await get(ticker))) as {
    title: string;
    ticker: string;
    cik_str: number;
  }[];
  const tokens = new Set(words(q));
  const symbols = new Set(q.match(/\b[A-Z][A-Z.-]{1,8}\b/g) || []);
  const scored = companies
    .map((c) => {
      const name = words(c.title).filter(
        (t) =>
          ![
            "inc",
            "corp",
            "co",
            "ltd",
            "plc",
            "company",
            "com",
            "de",
            "nv",
            "corporation",
            "holdings",
            "group",
            "llc",
            "sa",
          ].includes(t),
      );
      const exact =
        c.ticker.length >= 2 &&
        !["FY", "SEC", "USD", "US", "AI", "IT", "AT"].includes(c.ticker) &&
        symbols.has(c.ticker);
      const full = name.length && name.every((t) => tokens.has(t));
      const distinctive = name[0]?.length >= 5 && tokens.has(name[0]);
      return {
        c,
        score: full
          ? 200 + name.join("").length
          : exact
            ? 100
            : distinctive
              ? 1
              : 0,
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return [];
  if (
    scored.some(
      (x) => x.score === scored[0].score && x.c.cik_str !== scored[0].c.cik_str,
    )
  ) {
    if (scored[0].score >= 100) return [];
    scored.sort((a, b) => a.c.title.length - b.c.title.length);
    if (
      scored.length > 1 &&
      scored[0].score === scored[1].score &&
      scored[0].c.title.length === scored[1].c.title.length
    )
      return [];
  }
  const c = scored[0].c;
  const base = "https://data.sec.gov/submissions/";
  const data = JSON.parse(
    await get(base + "CIK" + String(c.cik_str).padStart(10, "0") + ".json"),
  );
  const year =
    q.match(
      /\b(?:fy|fiscal year|form 10[- ‐‑–]?[kq] (?:for|of))\s*((?:19|20)\d{2})\b/i,
    )?.[1] ??
    q.match(/((?:19|20)\d{2})\b(?=\s+(?:form\s+)?10[- ‐‑–]?[kq])/i)?.[1] ??
    q.match(/((?:19|20)\d{2})\b/)?.[1];
  const form = /10[- ‐‑–]?q\b/i.test(q) ? "10-Q" : "10-K";
  async function statements(acc: string, filingDate: string, reportDate: string) {
    const dir =
      "https://www.sec.gov/Archives/edgar/data/" +
      c.cik_str +
      "/" +
      acc.replaceAll("-", "") +
      "/";
    try {
      const xml = await get(dir + "FilingSummary.xml");
      const reports = [
        ...xml.matchAll(
          /<Report[^>]*>[\s\S]*?<ShortName>([^<]+)<\/ShortName>[\s\S]*?<HtmlFileName>(R\d+\.htm)<\/HtmlFileName>[\s\S]*?<\/Report>/gi,
        ),
      ]
        .filter(
          (m) =>
            /\b(balance\s+sheets?|financial\s+position|operations|income|cash\s+flows)\b/i.test(
              m[1],
            ) &&
            !/\b(parenthetical|details?|tables?|schedules?|notes?)\b/i.test(
              m[1],
            ),
        )
        .sort((a, b) => {
          const rank = (s: string) =>
            /\b(balance\s+sheets?|financial\s+position)\b/i.test(s) ? 0 : 1;
          return rank(a[1]) - rank(b[1]);
        })
        .slice(0, 4);
      return reports.map((m) =>
        result(
          dir + m[2],
          c.title + " " + form + " · " + m[1].trim() + " (" + reportDate + ")",
          "SEC EDGAR " + m[1].trim() + " period ending " + reportDate,
          filingDate,
          true,
        ),
      );
    } catch {
      return [];
    }
  }
  async function docs(r: any) {
    const hits: Hit[] = [];
    for (let i = 0; i < r.form.length; i++) {
      if (
        r.form[i] !== form ||
        !r.primaryDocument[i] ||
        (year && !r.reportDate[i]?.startsWith(year))
      )
        continue;
      const frags = await statements(
        r.accessionNumber[i],
        r.filingDate[i],
        r.reportDate[i],
      );
      hits.push(...frags);
      hits.push(
        result(
          "https://www.sec.gov/Archives/edgar/data/" +
            c.cik_str +
            "/" +
            r.accessionNumber[i].replaceAll("-", "") +
            "/" +
            r.primaryDocument[i],
          c.title + " " + form + " · " + r.reportDate[i],
          "SEC EDGAR period ending " + r.reportDate[i],
          r.filingDate[i],
          true,
        ),
      );
      if (hits.length >= 6) break;
    }
    return hits;
  }
  const recent = await docs(data.filings.recent);
  if (!year || recent.length) return recent;
  const old = data.filings.files?.find(
    (f: any) =>
      f.filingFrom.slice(0, 4) <= String(+year + 1) &&
      f.filingTo.slice(0, 4) >= year,
  );
  return old && /^CIK[\d-]+submissions-\d+\.json$/.test(old.name)
    ? await docs(JSON.parse(await get(base + old.name)))
    : [];
}
const citation = /\b(\d{1,4})\s+(F\.\s?[234](?:d|th)|U\.\s?S\.)\s+(\d{1,5})\b/i;
export async function cases(q: string, get: Get) {
  const cite = q.match(citation);
  if (!cite) return [];
  const base =
    "https://static.case.law/" +
    cite[2].replace(/[. ]/g, "").toLowerCase() +
    "/" +
    cite[1] +
    "/";
  const entries = JSON.parse(await get(base + "CasesMetadata.json"));
  return entries
    .filter(
      (e: any) =>
        String(e.first_page) === cite[3] && /^[\d-]+$/.test(e.file_name),
    )
    .map((e: any) =>
      result(
        base + "html/" + e.file_name + ".html",
        e.name_abbreviation + " · " + cite[0],
        e.court?.name || "",
        e.decision_date,
        true,
      ),
    );
}
export async function anthology(q: string, get: Get) {
  const base = "https://aclanthology.org/venues/acl/";
  const $ = load(await get(base));
  const year = q.match(/\b(?:19|20)\d{2}\b/)?.[0];
  const rows: Hit[] = [];
  $("a[href^='/volumes/']").each((_, a) => {
    const path = $(a).attr("href")!;
    const m = path.match(/^\/volumes\/(\d{4})\.acl-(long|short|main)\/$/);
    if (m && (!year || year === m[1]))
      rows.push(
        result(
          new URL(path, base).href,
          m[1] + " ACL " + $(a).text(),
          "Main conference proceedings " + m[2],
          undefined,
          true,
        ),
      );
  });
  rows.sort((a, b) => b.title.slice(0, 4).localeCompare(a.title.slice(0, 4)));
  return rows
    .filter((r) => r.title.slice(0, 4) === rows[0].title.slice(0, 4))
    .slice(0, 3);
}
export async function publisherIndex(q: string, index: string, get: Get) {
  const base = address(index);
  if (base.protocol !== "https:") return [];
  const $ = load(await get(index));
  $("nav,script,footer,style").remove();
  const rows: Hit[] = [];
  const year = q.match(/\b(?:19|20)\d{2}\b/)?.[0];
  $("a[href]").each((_, el) => {
    try {
      const a = $(el),
        u = address(new URL(a.attr("href")!, base).href);
      const title = clean(a.text()),
        text = clean(a.closest("li,tr,article").text()).slice(0, 300);
      if (
        u.protocol !== "https:" ||
        !(u.origin === base.origin || u.hostname === "www.sec.gov") ||
        !title ||
        /\.pdf$/i.test(u.pathname)
      )
        return;
      if (year && !(text + title + u.pathname).includes(year)) return;
      if (
        match(q, title + " " + text) === 0 &&
        !/10[- ]?k|annual report|opinion/i.test(title)
      )
        return;
      rows.push(result(u.href, title, text, undefined, true));
    } catch {}
  });
  return rows
    .sort(
      (a, b) =>
        match(q, b.title + " " + b.text) - match(q, a.title + " " + a.text),
    )
    .slice(0, 5);
}
export function plan(q: string): Provider[] {
  const kind = domain(q),
    jobs: Provider[] = [];
  const add = (name: string, lookup: Provider["lookup"]) =>
    jobs.push({ name, lookup });
  if (kind === "financial") add("EDGAR", (get) => filings(q, get));
  if (process.env.PUBLISHER_INDEXES) {
    try {
      const index = Object.entries(
        JSON.parse(process.env.PUBLISHER_INDEXES),
      ).find(
        ([key]) =>
          key.length > 1 && q.toLowerCase().includes(key.toLowerCase()),
      )?.[1];
      if (typeof index === "string")
        add("Publisher index", (get) => publisherIndex(q, index, get));
    } catch {}
  }
  if (kind === "legal") {
    if (citation.test(q)) add("Harvard CAP", (get) => cases(q, get));
    if (process.env.COURTLISTENER_TOKEN)
      add("CourtListener", async (get) => {
        const j = JSON.parse(
          await get(
            "https://www.courtlistener.com/api/rest/v4/search/?type=o&q=" +
              encode(q),
          ),
        );
        return j.results
          .slice(0, 5)
          .map((r: any) =>
            result(
              new URL(r.absolute_url, "https://www.courtlistener.com").href,
              r.caseName,
              r.court,
              r.dateFiled,
            ),
          );
      });
  }
  if (kind === "academic" && /\bacl\b|computational linguistics/i.test(q))
    add("ACL Anthology", (get) => anthology(q, get));
  if (
    kind === "technical" &&
    /\b(javascript|js|html|css|dom|web\s+api|http|fetch|cors|mdn|browser|svg|canvas|webgl|wasm|ecmascript)\b/i.test(
      q,
    )
  )
    add("MDN", async (get) => {
      const j = JSON.parse(
        await get("https://developer.mozilla.org/api/v1/search?q=" + encode(q)),
      );
      return j.documents
        .slice(0, 4)
        .filter((r: any) => match(q, r.title + " " + r.summary) > 0.15)
        .map((r: any) =>
          result(
            new URL(r.mdn_url, "https://developer.mozilla.org").href,
            r.title,
            r.summary,
            undefined,
            true,
          ),
        );
    });
  if (process.env.you_com_api)
    add(
      "You.com",
      async () => {
        const res = await fetch("https://ydc-index.io/v1/search", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": process.env.you_com_api!,
          },
          body: JSON.stringify({ query: q, count: 6 }),
          signal: AbortSignal.timeout(5500),
        });
        console.log("provider=You.com status=" + res.status);
        if (!res.ok) throw Error("HTTP " + res.status);
        const j = await res.json();
        const rows = j.results?.web || j.hits || [];
        return rows.map((r: any) =>
          result(
            r.url,
            r.title || r.url,
            (Array.isArray(r.snippets) ? r.snippets.join(" ") : r.description) ||
              "",
            r.page_age || undefined,
            true,
          ),
        );
      },
    );
  if (process.env.TAVILY_API_KEY)
    add(
      "Tavily",
      async () => {
        const res = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: process.env.TAVILY_API_KEY,
            query: q,
            search_depth: "basic",
            max_results: 6,
          }),
          signal: AbortSignal.timeout(5500),
        });
        if (!res.ok) throw Error("HTTP " + res.status);
        const j = await res.json();
        return (j.results || []).map((r: any) =>
          result(r.url, r.title || r.url, r.content || "", undefined, true),
        );
      },
    );
  if (process.env.BRAVE_SEARCH_KEY)
    add("Brave", async (get) => {
      const extra = {
        financial: ' ("investor relations" OR site:sec.gov)',
        legal:
          " (site:uscourts.gov OR site:supremecourt.gov OR site:law.justia.com)",
        technical: " (documentation OR engineering OR site:github.com)",
        academic: " (proceedings OR site:aclanthology.org)",
        general: "",
      }[kind];
      const j = JSON.parse(
        await get(
          "https://api.search.brave.com/res/v1/web/search?count=8&q=" +
            encode(q + extra),
        ),
      );
      return (j.web?.results || [])
        .slice(0, 8)
        .map((r: any) =>
          result(
            r.url,
            r.title,
            r.description,
            undefined,
            /(\.|^)(uscourts\.gov|supremecourt\.gov|sec\.gov|aclanthology\.org)$/.test(
              new URL(r.url).hostname,
            ),
          ),
        );
    });
  if (kind === "academic" || kind === "technical" || kind === "general")
    add("Crossref", async (get) => {
      const j = JSON.parse(
        await get(
          "https://api.crossref.org/works?rows=5&query.bibliographic=" +
            encode(q),
        ),
      );
      return j.message.items
        .filter(
          (r: any) => r.title?.[0] && r.URL && match(q, r.title[0]) >= 0.35,
        )
        .map((r: any) =>
          result(
            r.URL,
            r.title[0],
            r.publisher,
            r.published?.["date-parts"]?.[0]
              ?.map((s: number) => String(s).padStart(2, "0"))
              .join("-"),
          ),
        );
    });
  add("Wikipedia", async (get) => {
    async function lookup(terms: string) {
      const j = JSON.parse(
        await get(
          "https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srsearch=" +
            encode(terms),
        ),
      );
      if (j.error) throw Error("provider error");
      return j.query.search;
    }
    let rows = await lookup(q);
    const caseName = q.match(
      /\b([A-Z][A-Za-z0-9.'-]+(?:\s+[A-Z][A-Za-z0-9.'-]+){0,3}\s+v\.\s+[A-Z][A-Za-z0-9.'-]+(?:\s+[A-Z][A-Za-z0-9.'-]+){0,4})/,
    )?.[1];
    if (caseName) {
      const caseRows = await lookup(caseName);
      if (caseRows.length) rows = caseRows;
    }
    if (!rows.length && words(q).length > 4) {
      const compact = words(q)
        .filter(
          (w) =>
            ![
              "which",
              "was",
              "from",
              "per",
              "how",
              "many",
              "did",
              "total",
              "according",
              "as",
              "at",
              "when",
              "where",
              "who",
              "were",
              "does",
              "initial",
              "first",
              "stable",
              "newest",
              "two",
              "series",
              "feature",
              "minor",
              "release",
              "releases",
              "dates",
            ].includes(w),
        )
        .slice(0, 6)
        .join(" ");
      if (compact && compact !== q.toLowerCase()) rows = await lookup(compact);
      if (!rows.length) {
        const core = words(compact || q)
          .filter((w) => w.length >= 4)
          .sort((a, b) => b.length - a.length)
          .slice(0, 3)
          .join(" ");
        if (core && core !== compact) rows = await lookup(core);
      }
    }
    return rows.map((r: any) =>
      result(
        "https://en.wikipedia.org/wiki/" + encode(r.title.replaceAll(" ", "_")),
        r.title,
        load(r.snippet).text(),
        r.timestamp,
      ),
    );
  });
  return jobs;
}
export function failure(e: any) {
  const status = e?.message?.match(/^Upstream HTTP (\d+)/)?.[1];
  return status
    ? "HTTP " + status
    : e?.name === "TimeoutError" || e?.name === "AbortError"
      ? "timeout"
      : e?.publicError
        ? e.code
        : e instanceof SyntaxError
          ? "invalid response"
          : "transport or provider error";
}
export async function discover(
  q: string,
  signal: AbortSignal,
  trace: Trace = silent,
  custom?: Get,
  providers = plan(q),
) {
  const seen = new Map<string, Hit>();
  const stop = new AbortController();
  const end = AbortSignal.any([signal, stop.signal, AbortSignal.timeout(9200)]);
  let grace: NodeJS.Timeout | undefined;
  let requests = 0;
  let completed = 0;
  const get: Get = async (url) => {
    for (let attempt = 0; ; attempt++) {
      end.throwIfAborted();
      if (++requests > 9) throw Error("request budget");
      try {
        if (!custom && url === ticker) return await publicDirectory();
        return custom
          ? await custom(url)
          : await read(
              url,
              {} as Input,
              AbortSignal.any([end, AbortSignal.timeout(5000)]),
              0,
              "",
              true,
            );
      } catch (e) {
        if (end.aborted) throw end.reason;
        const reason = failure(e);
        trace("failed", url, reason, { attempt: attempt + 1 });
        if (
          attempt ||
          ![
            "HTTP 502",
            "HTTP 503",
            "HTTP 504",
            "timeout",
            "transport or provider error",
          ].includes(reason)
        )
          throw e;
        await new Promise((r) => setTimeout(r, 180));
      }
    }
  };
  async function run(job: Provider) {
    try {
      const rows = await job.lookup(get);
      completed++;
      trace("provider", "", job.name, { hits: rows.length });
      for (const r of rows) {
        if (!seen.has(r.url)) {
          seen.set(r.url, { ...r, provider: job.name });
          trace("found", r.url, job.name);
        }
      }
      // A complete general result set should not stall behind a slow
      // secondary index. Keep the full deadline for primary-source work.
      if (
        !custom &&
        !grace &&
        domain(q) === "general" &&
        rows.length >= 5 &&
        rows.some((r) => match(q, r.title) >= 0.75)
      ) {
        grace = setTimeout(() => stop.abort(), 650);
      }
    } catch (e) {
      trace(stop.signal.aborted ? "cancelled" : "unavailable", "", job.name, {
        reasonCode: stop.signal.aborted ? "sufficient results" : failure(e),
      });
    }
  }
  const specialized =
    providers[0] &&
    ["EDGAR", "Harvard CAP", "ACL Anthology", "MDN"].includes(
      providers[0].name,
    );
  const first = providers.slice(0, specialized ? 1 : 2);
  const initial = Promise.all(first.map(run));
  if (providers.length > first.length) {
    const fallback = new Promise<void>((resolve) =>
      setTimeout(resolve, 2600).unref(),
    );
    await Promise.race([initial, fallback]);
    if (![...seen.values()].some((r) => r.primary) && !end.aborted)
      await Promise.all(
        providers.slice(first.length, first.length + 3).map(run),
      );
  }
  await initial;
  clearTimeout(grace);
  if (!completed && providers.length)
    fail("internal", "No discovery provider was available. Retry later.");
  return [...seen.values()];
}
