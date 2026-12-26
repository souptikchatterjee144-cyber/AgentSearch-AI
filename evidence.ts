import { match, clean, type parse } from "./extract.ts";
type Slice = ReturnType<typeof parse>["slices"][number];
const calendar = String.raw`\b(?:\d{4}-\d\d-\d\d|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})\b`;
const change =
  /\b(?:effective|amend(?:ed|ment)?|suspend(?:ed)?|suspension|repeal(?:ed)?|expires?|in force|takes effect|commences?|supersed(?:es|ed)|applies from)\b/i;
function day(raw?: string) {
  if (!raw) return null;
  const ms = Date.parse(raw + " 00:00:00 UTC");
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  const n = raw.includes("-")
    ? Number(raw.slice(-2))
    : Number(raw.match(/\b\d{1,2}\b/)?.[0]);
  return n === d.getUTCDate() ? d.toISOString().slice(0, 10) : null;
}
export function target(query: string) {
  return day(query.match(new RegExp(calendar, "i"))?.[0]);
}
export function timing(text: string, asOf: string | null) {
  if (!asOf || !change.test(text)) return null;
  const start = day(
    text.match(
      new RegExp(
        "(?:effective|takes effect|in force|applies|commences?|suspended|suspension)(?:\\s+(?:from|on|as of|starting))?\\s*[:–-]?\\s*(" +
          calendar +
          ")",
        "i",
      ),
    )?.[1],
  );
  const end = day(
    text.match(
      new RegExp(
        "(?:through|until|expires?(?: on)?)\\s+(" + calendar + ")",
        "i",
      ),
    )?.[1],
  );
  if (start && start > asOf) return "future";
  if (end && end < asOf) return "past";
  return start ? "started" : "check";
}
export function order(slices: Slice[], query: string) {
  const asOf = target(query);
  const quote = clean(
    query.match(/["“]([^"”]{10,})["”]/)?.[1] || "",
  ).toLowerCase();
  return slices
    .map((s) => {
      const text = s.content;
      const phase = timing(text, asOf) || timing(s.title, asOf);
      const exact = quote && clean(text).toLowerCase().includes(quote);
      const reasoning =
        /\b(opinion|court|claim|constitution|ruling|sentence|held|judgment)\b/i.test(
          query,
        ) &&
        /\b(hold|held|conclude|no right|does not|cannot|not entitled|no constitutional|we reject)\b/i.test(
          text,
        );
      const numeric =
        s.kind === "table" && /\d/.test(text) && match(query, s.title) > 0;
      const proceedings =
        s.title === "Indexed proceedings entries" &&
        /\b(?:papers|accepted|conference|proceedings|count)\b/i.test(query);
      const version = query.match(/\bv(?:ersion\s*)?\d+(?:\.\d+)+\b/i)?.[0];
      const qLower = query.toLowerCase();
      const exactRow =
        s.kind === "table" &&
        text.split("\n").some((line) => {
          const cell = line.split(" | ")[0].trim().toLowerCase();
          return cell.length >= 4 && qLower.includes(cell);
        });
      const releaseDate =
        /\brelease\s+date\b/i.test(query) && /\brelease\s+date\b/i.test(text);
      const score =
        (proceedings ? 2 : 0) +
        (exactRow ? 1.5 : 0) +
        (releaseDate ? 1.0 : 0) +
        (numeric ? 0.25 : 0) +
        (version && text.includes(version) ? 0.65 : 0) +
        match(query, s.title) +
        match(query, text) +
        (exact ? 1 : 0) +
        (reasoning ? 0.45 : 0) +
        (phase === "started"
          ? 0.55
          : phase === "check"
            ? 0.2
            : phase
              ? -0.6
              : 0) -
        (s.title === "Unverified user reviews" && !/\breviews?\b/i.test(query)
          ? 2
          : 0);
      return { s, score, phase };
    })
    .sort((a, b) => b.score - a.score);
}
