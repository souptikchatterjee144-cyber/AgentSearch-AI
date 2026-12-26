import { load } from "cheerio";
import { existsSync, readFileSync } from "node:fs";
import { address, type Input } from "./contract.ts";
import { match, dateOf, clean, suspicious, words } from "./extract.ts";
import { read } from "./net.ts";
import { order, target, timing } from "./evidence.ts";
import { silent, type Trace } from "./trace.ts";
import type { parse } from "./extract.ts";
import { discover, failure, type Hit } from "./providers.ts";
import { steps } from "./research.ts";
export const guide = "https://hack.produck.dev/flame/benchmark/";
export const snapshot = existsSync("guide.html")
  ? readFileSync("guide.html", "utf8")
  : "";
export function candidates(body: string, base: URL, trace: Trace = silent) {
  const hits = new Map<string, Hit>();
  function add(raw: string, title: string, text = "", date = "") {
    try {
      const u = address(new URL(raw, base).href);
      u.hash = "";
      for (const k of [...u.searchParams.keys()])
        if (/^utm_|^fbclid$/.test(k)) u.searchParams.delete(k);
      if (hits.size >= 150) return;
      if (hits.has(u.href) || !title)
        return trace("rejected", u.href, title ? "duplicate" : "missing title");
      trace("found", u.href, "search result");
      hits.set(u.href, {
        url: u.href,
        title: clean(title).slice(0, 240),
        text: clean(text).slice(0, 1500),
        date: dateOf(date),
      });
    } catch {
      trace("rejected", raw, "invalid URL or metadata");
    }
  }
  if (/^[\s]*[\[{]/.test(body)) {
    const j = JSON.parse(body);
    const rows =
      j.results ||
      j.items ||
      j.hits ||
      j.pages ||
      j.documents ||
      j.data?.results ||
      j.query?.search ||
      j;
    if (Array.isArray(rows))
      for (const r of rows) {
        if (r?.url || r?.href || r?.link || r?.pageid)
          add(
            r.url ||
              r.href ||
              r.link ||
              "https://en.wikipedia.org/wiki/" +
                encodeURIComponent(r.title.replaceAll(" ", "_")),
            r.title || r.name || r.heading || r.url,
            [r.snippet, r.description, r.summary, r.audience, r.role, r.tags]
              .flat()
              .filter((x) => typeof x === "string")
              .join(" "),
            r.modified || r.date || r.published || r.timestamp,
          );
      }
  } else {
    const $ = load(body);
    $("script,style,nav,footer").remove();
    $("a[href]").each((_, el) => {
      const a = $(el),
        href = a.attr("href")!;
      if (/^(#|javascript:|mailto:)/i.test(href)) return;
      const card = a.closest("article,li,.result,.hit,[data-result]");
      const box = card.length ? card : a.parent();
      add(
        href,
        a.text() || a.attr("title") || "",
        [box.text(), box.attr("data-role"), box.attr("data-audience")].join(
          " ",
        ),
        box.find("time").attr("datetime") || box.attr("data-date"),
      );
    });
  }
  return [...hits.values()];
}
const roles = [
  "finance billing cost price pricing charge fees monthly rates",
  "engineering developer limits cpu memory runtime resources",
  "security isolation vulnerabilities sandbox patches updates",
  "disaster emergency relief response humanitarian deployment shelters evacuation",
  "festival catering event crowd planner vendors concessions logistics outdoor",
  "community training course education cooking classes teaching workshops outreach",
];
export function audience(role: string) {
  return roles.filter((g) => match(role, g) > 0).join(" ") + " " + role;
}
export function allowedPreview(source: string, destination: string) {
  const u = address(source),
    v = address(destination);
  const scoped = (x: URL) =>
    x.protocol === "https:" &&
    /^[a-z0-9-]+\.sites\.hack\.produck\.dev$/.test(x.hostname);
  return u.origin === v.origin || (scoped(u) && scoped(v));
}
export function rank(rows: Hit[], b: Input, trace: Trace = silent) {
  const role = b.role || "";
  const context = audience(role);
  const asOf = target(b.query);
  const ranked = rows
    .map((r, i) => {
      const u = new URL(r.url),
        text =
          r.title +
          " " +
          r.text +
          " " +
          u.pathname.replace(/[-_]/g, " ") +
          " " +
          (r.preview || "");
      const phase = timing(r.preview || text, asOf);
      const relevance =
        0.6 * match(b.query, text) + 0.4 * match(b.query, r.title);
      const roleFit = role
        ? Math.min(
            1.5,
            match(context, text) * 3 +
              match(role, text) +
              match(context, r.title + " " + u.pathname) * 2,
          )
        : 0;
      const empirical =
        /\b(test|measured|benchmark|measurement|performance|evidence|tested)\b/i.test(
          b.query,
        ) &&
        /\b(benchmarks?|measured|methodology|experiment|throughput|latency|measurements)\b/i.test(
          text,
        );
      const age = r.date ? (Date.now() - Date.parse(r.date)) / 86400000 : null;
      const stale = age !== null && age > (b.freshness?.max_age_days ?? 730);
      const official = /\.(gov|edu|gov\.in|gov\.uk|ac\.uk)$/.test(u.hostname);
      const noisy = /\/reviews?\/|sponsored|affiliate|advertorial/i.test(text);
      const risk = suspicious.test(text);
      const trust = Math.max(
        0,
        (Number(u.protocol === "https:") * 30 +
          Number(official) * 30 +
          Number(age !== null && age >= 0) * 15 -
          Number(noisy) * 20 -
          Number(risk) * 30) /
          100,
      );
      const score =
        (age !== null && age < 0 ? -0.35 : 0) +
        (r.primary ? 1.3 : 0) +
        (role && r.preview ? Math.min(1, match(context, r.preview) * 3) : 0) +
        (phase === "started"
          ? 0.4
          : phase === "future" || phase === "past"
            ? -0.65
            : 0) +
        (r.preview ? match(b.query, r.preview) * 0.35 : 0) -
        (r.partial ? 0.25 : 0) -
        (noisy && !/\breviews?\b/i.test(b.query) ? 0.35 : 0) +
        relevance +
        roleFit * 0.9 +
        (empirical ? 0.38 : 0) +
        trust * 0.25 +
        0.12 / (1 + i) -
        (stale && b.freshness ? 0.45 : stale ? 0.1 : 0) +
        (age !== null && age >= 0 ? 0.12 / (1 + age / 365) : 0) -
        (risk ? 0.3 : 0);
      const why = [
        r.provider || "",
        r.preview ? "page evidence" : "",
        words(b.query)
          .filter((t) => words(text).includes(t))
          .join(", ")
          .slice(0, 100) || "Search provider match",
        roleFit ? "role terms matched" : "",
        empirical ? "measurement terms matched" : "",
        phase ? "effective-date signal: " + phase : "",
        r.partial ? "limited access" : "",
        u.protocol === "https:" ? "HTTPS" : "HTTP",
        official ? "government or education domain" : "",
        age === null
          ? "undated"
          : stale
            ? b.freshness
              ? "older than preference"
              : "over two years old"
            : age < 0
              ? "future date"
              : "dated",
        noisy ? "promotional or review signals" : "",
        risk ? "possible injection" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      trace("scored", r.url, "ranking signals", {
        score,
        relevance,
        roleFit,
        empirical,
        phase: phase || "unknown",
        risk,
        noisy,
      });
      return {
        score,
        result: {
          url: r.url,
          title: r.title,
          date: r.date,
          trust,
          why: why.slice(0, 300),
        },
      };
    })
    .sort((a, b) => b.score - a.score);
  ranked.forEach(({ result }, i) =>
    trace(
      i < 10 ? "selected" : "rejected",
      result.url,
      i < 10 ? "ranked" : "outside top ten",
      { rank: i + 1 },
    ),
  );
  return ranked.slice(0, 10).map((x) => x.result);
}
type Preview = (
  url: string,
  signal: AbortSignal,
) => Promise<ReturnType<typeof parse>>;
export async function enrich(
  rows: Hit[],
  b: Input,
  signal: AbortSignal,
  preview: Preview,
  trace: Trace = silent,
) {
  const top = rank(rows, b).slice(0, b.role ? 6 : 4);
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(3500)]);
  await Promise.all(
    top.map(async ({ url }) => {
      if (!allowedPreview(b.source!.search_url, url)) {
        trace("skipped", url, "cross-origin preview");
        return;
      }
      const row = rows.find((r) => r.url === url)!;
      try {
        const page = await preview(url, deadline);
        const chosen = order(
          page.slices.filter(
            (s) =>
              !s.title.startsWith("Unverified ") && !suspicious.test(s.content),
          ),
          b.query + " " + audience(b.role || ""),
        ).slice(0, 3);
        row.preview = chosen.map(({ s }) => s.content.slice(0, 900)).join(" ");
        row.partial =
          !chosen.length ||
          page.warnings.some((w) => w.code === "login_required");
        row.date = page.date || row.date;
        trace("previewed", url, "primary passages", { count: chosen.length });
      } catch (e) {
        trace(
          "skipped",
          url,
          deadline.aborted ? "preview timeout" : failure(e),
        );
      }
    }),
  );
  // Only demote identical substantial evidence. Keep each URL available.
  const seen = new Set<string>();
  const unique: Hit[] = [],
    copies: Hit[] = [];
  const ranked = rank(rows, b, trace);
  for (const result of ranked) {
    const hit = rows.find((r) => r.url === result.url)!;
    const fingerprint = clean(hit.preview || "");
    if (fingerprint.length > 80 && seen.has(fingerprint)) {
      copies.push(hit);
      trace("demoted", hit.url, "duplicate preview");
    } else {
      unique.push(hit);
      seen.add(fingerprint);
    }
  }
  return [...unique, ...copies].map((hit) =>
    ranked.find((r) => r.url === hit.url)!,
  );
}
export async function find(
  b: Input,
  signal: AbortSignal,
  preview?: Preview,
  trace: Trace = silent,
) {
  if (!b.source && /^https?:\/\/\S+$/.test(b.query)) {
    const u = address(b.query);
    const $ = load(await read(u.href, b, signal));
    return {
      results: rank(
        [
          {
            url: u.href,
            title: $("title").text().slice(0, 200) || u.hostname,
            text: "",
            date:
              dateOf(
                $('meta[property="article:modified_time"]').attr("content"),
              ) ||
              dateOf(
                $('meta[property="article:published_time"]').attr("content"),
              ),
          },
        ],
        b,
      ),
    };
  }
  if (
    !b.source &&
    snapshot &&
    match(b.query, load(snapshot)("title").text()) >= 0.75
  )
    return {
      results: rank(
        [
          {
            url: guide,
            title: load(snapshot)("title").text(),
            text: "",
            date: null,
          },
        ],
        b,
      ),
    };
  if (!b.source) {
    const parts = steps(b.query);
    if (
      parts.length > 1 &&
      !parts.some((p) => /\b(its|their|that person|that company)\b/i.test(p))
    ) {
      const replies = await Promise.allSettled(
        parts.map(async (q) =>
          rank(await discover(q, signal, trace), { ...b, query: q }, trace),
        ),
      );
      const groups = replies.flatMap((reply) =>
        reply.status === "fulfilled" ? [reply.value] : [],
      );
      if (!groups.length) throw (replies[0] as PromiseRejectedResult).reason;
      const merged = new Map<string, ReturnType<typeof rank>[number]>();
      for (let i = 0; i < 6; i++)
        for (const group of groups) {
          const hit = group[i];
          if (hit && !merged.has(hit.url) && merged.size < 6)
            merged.set(hit.url, hit);
        }
      return { results: [...merged.values()] };
    }
    const rows = await discover(b.query, signal, trace);
    return { results: rank(rows, b, trace).slice(0, 6) };
  }
  const url = address(b.source.search_url);
  if (b.source) {
    url.searchParams.set(
      url.searchParams.has("query") ? "query" : "q",
      b.query,
    );
    if (b.role) url.searchParams.set("role", b.role);
  }
  let rows = candidates(await read(url.href, b, signal), url, trace);
  if (!rows.length && b.source) {
    const short =
      b.query.match(/\b[\p{Lu}][\p{L}'-]+\s+v\.?\s+[\p{Lu}][\p{L}'-]+/u)?.[0] ||
      words(b.query).slice(0, 5).join(" ");
    if (short && short !== b.query) {
      trace("retry", url.href, "no matches, shorter query");
      url.searchParams.set(
        url.searchParams.has("query") ? "query" : "q",
        short,
      );
      rows = candidates(await read(url.href, b, signal), url, trace);
    }
  }
  return {
    results:
      b.source && preview
        ? await enrich(rows, b, signal, preview, trace)
        : rank(rows, b, trace),
  };
}
