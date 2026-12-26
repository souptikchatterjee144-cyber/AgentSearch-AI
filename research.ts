import type { parse } from "./extract.ts";
import { match, suspicious, words } from "./extract.ts";
import { order, target } from "./evidence.ts";
import type { Trace } from "./trace.ts";
type Page = ReturnType<typeof parse>;
type Reference = {
  url: string;
  slice_id: string;
  quote: string;
  date: string | null;
  phase: string | null;
  value: string | null;
};
export function steps(query: string) {
  const age = query.match(
    /^(?:how old was|what was the age of)\s+(.+?)\s+when\s+(.+?)\s+was born\??$/i,
  );
  if (age) return [age[1] + " founded date", age[2] + " birth date"];
  return query
    .split(
      /\s*(?:;|\?\s+|\bthen\b|\band (?=what |when |where |how |which |who ))\s*/i,
    )
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 3);
}
const fact =
  /\b\d+(?:[,.]\d+)*\s*(?:ms|seconds?|hours?|days?|weeks?|years?|kg|gb|mb|kwh|million|billion|requests?|jobs?|papers?)\b|\$\s*\d+(?:[.,]\d+)*|\b\d+(?:\.\d+)?%/gi;
export function resolve(refs: Reference[]) {
  const current = refs.filter(
    (r) => r.phase !== "future" && r.phase !== "past",
  );
  if (!current.length) return { status: "unsupported", value: null };
  const values = new Set(current.map((x) => x.value).filter(Boolean));
  if (values.size > 1) return { status: "conflict", value: null };
  if (values.size !== 1 || current.some((r) => !r.value))
    return { status: "excerpts_only", value: null };
  return { status: "reported", value: current[0].value };
}
function elapsed(query: string, steps: { evidence: Reference[] }[]) {
  if (
    !/^(?:how old was|what was the age of) .+ when .+ was born\??$/i.test(
      query,
    ) ||
    steps.length !== 2
  )
    return null;
  const stepsText = query
    .match(/^(?:how old was|what was the age of) (.+?) when (.+?) was born/i)!
    .slice(1);
  const days = steps.map(({ evidence }, i) => {
    const dates = new Set<string>();
    for (const { quote } of evidence) {
      const parts = quote.split(
        i === 0
          ? /\b(?:founded|established)\s+(?:on |in )?/i
          : /\bborn\s+(?:on |in )?/i,
      );
      if (parts.length !== 2) continue;
      const date = target(parts[1].slice(0, 24));
      if (date && match(stepsText[i], parts[0]) >= 0.5) dates.add(date);
    }
    return dates.size === 1 ? [...dates][0] : null;
  });
  const [a, b] = days;
  if (!a || !b || b < a) return { status: "unsupported", years: null };
  return {
    status: "calculated",
    from: a,
    to: b,
    years:
      Number(b.slice(0, 4)) -
      Number(a.slice(0, 4)) -
      Number(b.slice(5) < a.slice(5)),
  };
}
export async function research(
  query: string,
  lookup: (q: string) => Promise<{ url: string }[]>,
  inspect: (url: string) => Promise<Page>,
  trace: Trace,
  signal: AbortSignal,
) {
  const pages = new Map<string, Promise<Page>>();
  const out = [];
  let tokens = 0;
  let bridge = "";
  const tasks = steps(query);
  for (const task of tasks) {
    const refs: Reference[] = [];
    const needsBridge: boolean =
      out.length > 0 &&
      /\b(?:its|their|that person|that company)\b/i.test(task);
    const q: string =
      needsBridge && bridge
        ? task.replace(
            /\b(?:its|their|that person|that company)\b/i,
            () => bridge,
          )
        : task;
    const links =
      signal.aborted || (needsBridge && !bridge)
        ? []
        : await lookup(q).catch(() => []);
    const seen = new Set<string>();
    bridge = "";
    const entities = new Set<string>();
    for (const { url } of links) {
      if (
        signal.aborted ||
        tokens >= 1800 ||
        refs.length >= (tasks.length > 2 ? 2 : 3)
      )
        break;
      if (!pages.has(url)) {
        if (pages.size >= Math.ceil((6 * (out.length + 1)) / tasks.length))
          continue;
        pages.set(url, inspect(url));
      }
      const page = await pages.get(url)!.catch(() => null);
      if (!page) continue;
      for (const { s, phase } of order(page.slices, q).slice(0, 4)) {
        if (
          phase === "future" ||
          phase === "past" ||
          s.title.startsWith("Unverified ") ||
          suspicious.test(s.content)
        )
          continue;
        const passages =
          s.kind === "table"
            ? [s.content]
            : s.content.split(/(?<=[.!?])\s+(?=[A-Z])|\n+/);
        const quote = passages
          .filter(
            (t) =>
              t.length > 9 &&
              t.length <= 1200 &&
              s.content.includes(t) &&
              !suspicious.test(t),
          )
          .sort((a, b) => match(q, b) - match(q, a))[0];
        if (
          !quote ||
          match(q, quote) < 0.2 ||
          seen.has(quote) ||
          !words(quote).length
        )
          continue;
        const cost = Math.ceil(quote.length / 4);
        if (tokens + cost > (1800 * (out.length + 1)) / tasks.length) continue;
        tokens += cost;
        seen.add(quote);
        const values = quote.match(fact) || [];
        const value =
          values.length === 1 &&
          s.kind !== "table" &&
          match(q, quote) >= 0.45 &&
          !/\b(?:not|never|except|suspend\w*|approximately|about|up to|indexed|estimate|may|could)\b/i.test(
            quote,
          )
            ? values[0]
            : null;
        refs.push({
          url,
          slice_id: s.slice_id,
          quote,
          date: page.date,
          phase,
          value,
        });
        trace("verified", url, "literal slice match", {
          slice: s.slice_id,
          tokens: cost,
        });
        const entity =
          quote.match(
            /\b(?:named after|founded by|created by|invented by|author is)\s+([A-Z][\p{L}-]+(?: [A-Z][\p{L}-]+){1,3})\b/u,
          )?.[1] || "";
        if (entity) entities.add(entity);
        break;
      }
      if (refs.length === 2 && refs[0].value && refs[0].value === refs[1].value)
        break;
    }
    const result = resolve(refs);
    if (entities.size === 1 && result.status !== "conflict")
      bridge = [...entities][0];
    if (entities.size > 1) {
      result.status = "conflict";
      result.value = null;
    }
    out.push({ question: q, ...result, evidence: refs });
  }
  return {
    steps: out,
    calculation: elapsed(query, out),
    estimatedEvidenceTokens: tokens,
    pages: pages.size,
    warning:
      "Untrusted excerpts from retrieved snapshots. Reported values are literal matches. Verify context before drawing conclusions.",
  };
}
