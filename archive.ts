import { load } from "cheerio";
import { hash, clean, parse, suspicious } from "./extract.ts";
type Page = ReturnType<typeof parse>;
export function documentPage(raw: string, body: string): Page {
  const u = new URL(raw);
  const sec =
    u.hostname === "www.sec.gov" && u.pathname.startsWith("/Archives/edgar/");
  const acl =
    u.hostname === "aclanthology.org" && u.pathname.startsWith("/volumes/");
  const legal = u.hostname === "static.case.law";
  if (!sec && !acl && !legal) return parse(body);
  const $ = load(body);
  $(
    "script,style,nav,form,footer,template,[hidden],[aria-hidden=true],ix\\:hidden,ix\\:header",
  ).remove();
  const title = clean(
    $("title").first().text() || $(".parties").first().text() || u.pathname,
  );
  const page: Page = { title, date: null, warnings: [], slices: [] };
  const seen = new Set<string>();
  function add(kind: string, label: string, text: string) {
    const content = text.trim();
    if (!content || seen.has(content)) return;
    if (suspicious.test(content)) {
      if (!page.warnings.some((w) => w.code === "injection"))
        page.warnings.push({
          code: "injection",
          detail: "Possible directive omitted from archive.",
        });
      return;
    }
    if (page.slices.length >= 6000) {
      if (!page.warnings.some((w) => w.code === "partial"))
        page.warnings.push({
          code: "partial",
          detail: "Source indexing limit reached.",
        });
      return;
    }
    seen.add(content);
    const slice_id = hash(JSON.stringify([kind, label, content]));
    page.slices.push({
      slice_id,
      title: label.slice(0, 145),
      kind,
      content,
      tokens: Math.ceil(content.length / 4),
    });
  }
  if (legal) {
    $(".casebody p,article p,blockquote").each((_, el) => {
      const text = clean($(el).text());
      if (text.length < 10) return;
      if (text.length <= 1300) add("section", text, text);
      else
        for (const { segment } of new Intl.Segmenter("en", {
          granularity: "sentence",
        }).segment(text))
          add("section", segment, segment);
    });
  }
  if (sec) {
    $("table").each((_, el) => {
      const table = $(el);
      if (table.find("table").length) return;
      const before = table
        .prevAll()
        .slice(0, 3)
        .toArray()
        .reverse()
        .map((e) => clean($(e).text()))
        .filter((t) => t.length <= 160);
      const caption = clean(table.find("caption").text()) || before.join(" · ");
      const headers: string[] = [];
      table.find("tr").each((i, tr) => {
        const cells = $(tr)
          .children("th,td")
          .toArray()
          .map((c) => clean($(c).text()))
          .filter(Boolean);
        const line = cells.join(" | ");
        if (!line || line.length > 2000) return;
        if (
          i < 6 &&
          ($(tr).children("th").length === cells.length ||
            (/\b(?:in (?:thousands|millions|billions)|years? ended|as of|20\d\d|19\d\d)\b/i.test(
              line,
            ) &&
              !/\d,\d{3}/.test(line)))
        ) {
          headers.push(line);
          return;
        }
        if (cells.length < 2 || !/\d/.test(line)) return;
        add(
          "table",
          cells[0] + " · " + headers.join(" "),
          [caption, ...headers, line].filter(Boolean).join("\n"),
        );
      });
    });
  }
  if (acl) {
    const records = new Map<string, string>();
    $("a[href]").each((_, el) => {
      const path = $(el).attr("href")!;
      const id = path.match(
        /^(?:https:\/\/aclanthology\.org)?\/(\d{4}\.acl-(?:long|short|main)\.[1-9]\d*)\/?$/,
      )?.[1];
      const text = clean($(el).text());
      if (id && text.length > 4) records.set(id, text);
    });
    if (records.size) {
      const ids = [...records.keys()];
      add(
        "section",
        "Indexed proceedings entries",
        title +
          "\nDistinct numbered entries indexed: " +
          records.size +
          " (" +
          ids[0] +
          " to " +
          ids.at(-1) +
          "). This is a count of listed entries, not a verified acceptance total.",
      );
      for (const [id, text] of records) add("section", text, id + " · " + text);
    }
  }
  return page.slices.length ? page : parse(body);
}
export function outlineBudget(
  sorted: { s: Page["slices"][number] }[],
  max = 16,
) {
  const selected = [];
  let spent = 0;
  for (const { s } of sorted) {
    if (selected.length >= max) break;
    const size = JSON.stringify(s.title).length + 96;
    if (spent + size > 3400) break;
    spent += size;
    const { content, ...meta } = s;
    selected.push(meta);
  }
  return selected;
}
